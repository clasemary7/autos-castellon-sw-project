const { dataSource } = require('../db/data-source');
const { postJournal } = require('./accounting.service');

function badRequest(message) {
  const e = new Error(message || 'Datos inválidos');
  e.status = 400;
  return e;
}

function isUuid(v) {
  return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function repo() { return dataSource.getRepository('Purchase'); }
function vehicleRepo() { return dataSource.getRepository('Vehicle'); }

async function createPurchase({ VehicleId, Fecha, Proveedor, CostoTotal, Notas, IsCredit }) {
  if (!isUuid(VehicleId)) throw badRequest('VehicleId inválido');
  const v = await vehicleRepo().findOne({ where: { VehicleId } });
  if (!v) throw badRequest('Vehículo no existe');
  const d = new Date(Fecha || new Date());
  if (Number.isNaN(d.getTime())) throw badRequest('Fecha inválida');
  const costo = Number(CostoTotal);
  if (!Number.isFinite(costo) || costo < 0) throw badRequest('CostoTotal inválido');

  const entity = repo().create({ VehicleId, Fecha: d.toISOString().slice(0,10), Proveedor: Proveedor || null, CostoTotal: costo, Notas: Notas || null });
  const saved = await repo().save(entity);
  // Actualizar costo de vehículo si no está establecido
  if (!v.Costo || Number(v.Costo) === 0) {
    await vehicleRepo().update({ VehicleId }, { Costo: costo });
  }
  // Asiento contable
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
  if (!isUuid(purchaseId)) throw badRequest('Id inválido');
  const purchase = await getPurchase(purchaseId);
  if (!purchase) throw badRequest('Compra no existe');
  const apRow = (await dataSource.query('SELECT "AccountId" FROM ac."SystemAccount" WHERE "Key"=$1', ['AP']))[0];
  const apId = apRow?.AccountId;
  if (!apId) return { purchaseId, total: Number(purchase.CostoTotal||0), paid: 0, balance: Number(purchase.CostoTotal||0) };
  const row = (await dataSource.query(`
    SELECT COALESCE(SUM(l."Credit"),0) AS c, COALESCE(SUM(l."Debit"),0) AS d
    FROM ac."JournalLine" l
    JOIN ac."JournalEntry" j ON j."JournalId"=l."JournalId"
    WHERE j."RefId"=$1 AND l."AccountId"=$2
  `, [purchaseId, apId]))[0] || { c:0, d:0 };
  const credited = Number(row.c||0); // alta AP
  const debited = Number(row.d||0);  // pagos a AP
  const balance = credited - debited;
  return { purchaseId, total: credited || Number(purchase.CostoTotal||0), paid: debited, balance };
}

async function addPurchasePayment(purchaseId, { Fecha, Monto, Method, Nota }) {
  if (!isUuid(purchaseId)) throw badRequest('Id inválido');
  const purchase = await getPurchase(purchaseId);
  if (!purchase) throw badRequest('Compra no existe');
  const amount = Number(Monto);
  if (!Number.isFinite(amount) || amount <= 0) throw badRequest('Monto inválido');
  const d = Fecha ? new Date(Fecha) : new Date(); if (Number.isNaN(d.getTime())) throw badRequest('Fecha inválida');
  // Accounts
  const apRow = (await dataSource.query('SELECT "AccountId" FROM ac."SystemAccount" WHERE "Key"=$1', ['AP']))[0];
  if (!apRow) throw badRequest('Cuenta AP no configurada');
  const methodKey = String(Method||'').toUpperCase() === 'BANK' ? 'BANK' : 'CASH';
  const payRow = (await dataSource.query('SELECT "AccountId" FROM ac."SystemAccount" WHERE "Key"=$1', [methodKey]))[0];
  if (!payRow) throw badRequest('Cuenta de pago no configurada');
  await postJournal({
    Fecha: d.toISOString(),
    Concepto: 'Pago de compra',
    RefType: 'PURCHASE_PAYMENT', RefId: purchaseId,
    lines: [
      { AccountId: apRow.AccountId, Debit: amount, Credit: 0, Nota: Nota || null },
      { AccountId: payRow.AccountId, Debit: 0, Credit: amount, Nota: Nota || null },
    ],
  });
  return getPurchaseBalance(purchaseId);
}

module.exports = { createPurchase, listPurchases, getPurchase, getPurchaseBalance, addPurchasePayment };
