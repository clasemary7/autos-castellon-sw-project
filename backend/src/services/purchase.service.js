const { dataSource } = require('../db/data-source');
const { postJournal } = require('./accounting.service');

function badRequest(message) {
  const e = new Error(message || 'Datos invalidos');
  e.status = 400;
  return e;
}

function isUuid(v) {
  return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function repo() { return dataSource.getRepository('Purchase'); }
function vehicleRepo() { return dataSource.getRepository('Vehicle'); }
function purchasePaymentRepo() { return dataSource.getRepository('PurchasePayment'); }

async function resolveAvailableStatusId() {
  const rows = await dataSource.query('SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"=$1', ['DISPONIBLE']);
  if (rows && rows[0]) return rows[0].StatusId;
  return 1;
}

async function ensureVehicle({ VehicleId, Fecha, CostoTotal, vehicle }) {
  const hasVehicleId = VehicleId !== undefined && VehicleId !== null && String(VehicleId).trim() !== '';
  if (hasVehicleId) {
    const vid = String(VehicleId).trim();
    if (!isUuid(vid)) throw badRequest('VehicleId invalido');
    const existing = await vehicleRepo().findOne({ where: { VehicleId: vid } });
    if (!existing) throw badRequest('Vehiculo no existe');
    return existing.VehicleId;
  }
  if (!vehicle || !vehicle.Marca || !vehicle.Modelo) throw badRequest('Datos de vehiculo incompletos');
  const anio = Number(vehicle.Anio || new Date().getFullYear());
  if (!Number.isInteger(anio) || anio < 1970 || anio > new Date().getFullYear() + 1) throw badRequest('Año de vehiculo invalido');
  const statusId = await resolveAvailableStatusId();
  const payload = {
    Marca: vehicle.Marca,
    Modelo: vehicle.Modelo,
    Anio: anio,
    VIN: vehicle.VIN || null,
    Placa: vehicle.Placa || null,
    Color: vehicle.Color || null,
    NumeroChasis: vehicle.NumeroChasis || null,
    NumeroMotor: vehicle.NumeroMotor || null,
    Costo: Number(CostoTotal || 0),
    PrecioVenta: vehicle.PrecioVenta != null && vehicle.PrecioVenta !== '' ? Number(vehicle.PrecioVenta) : null,
    Impuestos: vehicle.Impuestos != null && vehicle.Impuestos !== '' ? Number(vehicle.Impuestos) : 0,
    StatusId: statusId,
    FechaIngreso: (Fecha ? new Date(Fecha) : new Date()).toISOString().slice(0, 10),
  };
  const created = vehicleRepo().create(payload);
  const saved = await vehicleRepo().save(created);
  return saved.VehicleId;
}

async function createPurchase({ VehicleId, Fecha, Proveedor, CostoTotal, Notas, IsCredit, NumeroRecibo, vehicle }) {
  const d = new Date(Fecha || new Date());
  if (Number.isNaN(d.getTime())) throw badRequest('Fecha invalida');
  const costo = Number(CostoTotal);
  if (!Number.isFinite(costo) || costo < 0) throw badRequest('CostoTotal invalido');
  const vehicleId = await ensureVehicle({ VehicleId, Fecha: d.toISOString().slice(0, 10), CostoTotal: costo, vehicle });
  const receipt = NumeroRecibo ? String(NumeroRecibo).trim() : '';
  if (!receipt) throw badRequest('NumeroRecibo requerido');
  if (receipt.length > 120) throw badRequest('NumeroRecibo demasiado largo');

  const entity = repo().create({
    VehicleId: vehicleId,
    Fecha: d.toISOString().slice(0, 10),
    Proveedor: Proveedor || null,
    CostoTotal: costo,
    Notas: Notas || null,
    NumeroRecibo: receipt,
  });
  const saved = await repo().save(entity);
  await vehicleRepo().update({ VehicleId: vehicleId }, { Costo: costo });
  try {
    const { postPurchaseJournal } = require('./accounting.service');
    await postPurchaseJournal({ purchase: saved, isCredit: Boolean(IsCredit) });
  } catch (_) { /* noop contable */ }
  return saved;
}

// additional helpers and payments
async function listPurchases({ vehicleId } = {}) {
  const qb = repo().createQueryBuilder('p').orderBy('p.Fecha', 'DESC');
  if (vehicleId) qb.andWhere('p.VehicleId = :vehicleId', { vehicleId });
  return qb.getMany();
}

async function getPurchase(id) { return repo().findOne({ where: { PurchaseId: id } }); }

async function getPurchaseBalance(purchaseId) {
  if (!isUuid(purchaseId)) throw badRequest('Id invalido');
  const purchase = await getPurchase(purchaseId);
  if (!purchase) throw badRequest('Compra no existe');
  const payments = await dataSource.query('SELECT * FROM ac."PurchasePayment" WHERE "PurchaseId"=$1 ORDER BY "Fecha" ASC', [purchaseId]);
  const apRow = (await dataSource.query('SELECT "AccountId" FROM ac."SystemAccount" WHERE "Key"=$1', ['AP']))[0];
  const apId = apRow?.AccountId;
  if (!apId) return { purchaseId, total: Number(purchase.CostoTotal || 0), paid: 0, balance: Number(purchase.CostoTotal || 0) };
  const row = (await dataSource.query(`
    SELECT COALESCE(SUM(l."Credit"),0) AS c, COALESCE(SUM(l."Debit"),0) AS d
    FROM ac."JournalLine" l
    JOIN ac."JournalEntry" j ON j."JournalId"=l."JournalId"
    WHERE j."RefId"=$1 AND l."AccountId"=$2
  `, [purchaseId, apId]))[0] || { c: 0, d: 0 };
  const credited = Number(row.c || 0);
  const debited = Number(row.d || 0);
  const balance = credited - debited;
  return { purchaseId, total: credited || Number(purchase.CostoTotal || 0), paid: debited, balance, payments };
}

async function addPurchasePayment(purchaseId, { Fecha, Monto, Method, Nota, NumeroRecibo }) {
  if (!isUuid(purchaseId)) throw badRequest('Id invalido');
  const purchase = await getPurchase(purchaseId);
  if (!purchase) throw badRequest('Compra no existe');
  const amount = Number(Monto);
  if (!Number.isFinite(amount) || amount <= 0) throw badRequest('Monto invalido');
  const d = Fecha ? new Date(Fecha) : new Date(); if (Number.isNaN(d.getTime())) throw badRequest('Fecha invalida');
  const receipt = NumeroRecibo ? String(NumeroRecibo).trim() : '';
  if (!receipt) throw badRequest('NumeroRecibo requerido');
  if (receipt.length > 120) throw badRequest('NumeroRecibo demasiado largo');
  const apRow = (await dataSource.query('SELECT "AccountId" FROM ac."SystemAccount" WHERE "Key"=$1', ['AP']))[0];
  if (!apRow) throw badRequest('Cuenta AP no configurada');
  const methodKey = String(Method || '').toUpperCase() === 'BANK' ? 'BANK' : 'CASH';
  const payRow = (await dataSource.query('SELECT "AccountId" FROM ac."SystemAccount" WHERE "Key"=$1', [methodKey]))[0];
  if (!payRow) throw badRequest('Cuenta de pago no configurada');

  await purchasePaymentRepo().save({
    PurchaseId: purchaseId,
    Fecha: d.toISOString(),
    Monto: amount,
    Method: methodKey,
    Nota: Nota || null,
    NumeroRecibo: receipt,
  });
  await postJournal({
    Fecha: d.toISOString(),
    Concepto: 'Pago de compra',
    RefType: 'PURCHASE_PAYMENT', RefId: purchaseId,
    lines: [
      { AccountId: apRow.AccountId, Debit: amount, Credit: 0, Nota: Nota || null },
      { AccountId: payRow.AccountId, Debit: 0, Credit: amount, Nota: Nota || null },
    ],
  });
  const balance = await getPurchaseBalance(purchaseId);
  return { ...balance, NumeroRecibo: receipt };
}

module.exports = { createPurchase, listPurchases, getPurchase, getPurchaseBalance, addPurchasePayment };
