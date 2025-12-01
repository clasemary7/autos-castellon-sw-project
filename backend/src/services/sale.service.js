const { dataSource } = require('../db/data-source');

function badRequest(message) {
  const e = new Error(message || 'Datos invalidos');
  e.status = 400;
  return e;
}

// Valida formato UUID para ids
function isUuid(v) {
  return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function saleRepo() { return dataSource.getRepository('Sale'); }
function paymentRepo() { return dataSource.getRepository('Payment'); }

// Genera un numero de recibo legible (prefijo-fecha-aleatorio)
function generateReceiptNumber(prefix = 'RC') {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${date}-${rand}`;
}

// Obtiene metodo de pago por defecto (efectivo) o cualquiera disponible
async function getDefaultCashMethodId() {
  const row = (await dataSource.query('SELECT "MethodId" FROM ac."PaymentMethod" WHERE UPPER("Name") LIKE $1 LIMIT 1', ['EFECTIVO%']))[0];
  if (row) return Number(row.MethodId);
  const any = (await dataSource.query('SELECT "MethodId" FROM ac."PaymentMethod" ORDER BY "MethodId" ASC LIMIT 1'))[0];
  return any ? Number(any.MethodId) : null;
}

// Crear venta + marcar vehiculo como vendido + asiento contable + pago contado automatico
async function createSale({ VehicleId, Fecha, Precio, TypeId, ClientId, VendedorId, Observaciones }) {
  if (!isUuid(VehicleId)) throw badRequest('VehicleId invalido');
  const precio = Number(Precio);
  if (!Number.isFinite(precio) || precio <= 0) throw badRequest('Precio invalido');
  const typeId = Number(TypeId);
  if (!Number.isInteger(typeId)) throw badRequest('TypeId invalido');
  if (ClientId && !isUuid(ClientId)) throw badRequest('ClientId invalido');
  if (VendedorId && !isUuid(VendedorId)) throw badRequest('VendedorId invalido');
  const d = Fecha ? new Date(Fecha) : new Date();
  if (Number.isNaN(d.getTime())) throw badRequest('Fecha invalida');

  const entity = saleRepo().create({
    VehicleId,
    Fecha: d.toISOString(),
    Precio: precio,
    TypeId: typeId,
    ClientId: ClientId || null,
    VendedorId: VendedorId || null,
    Observaciones: Observaciones || null,
  });
  const saved = await saleRepo().save(entity);

  try {
    const rows = await dataSource.query('SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"=$1', ['VENDIDO']);
    if (rows && rows[0]) {
      await dataSource.query('UPDATE ac."Vehicle" SET "StatusId"=$1 WHERE "VehicleId"=$2', [rows[0].StatusId, VehicleId]);
    }
  } catch (_) { /* noop */ }

  try {
    const veh = (await dataSource.query('SELECT "Marca","Modelo","Costo" FROM ac."Vehicle" WHERE "VehicleId"=$1', [VehicleId]))[0] || null;
    const st = (await dataSource.query('SELECT "Name" FROM ac."SaleType" WHERE "TypeId"=$1', [typeId]))[0];
    const saleTypeName = st ? st.Name : '';
    const { postSaleJournal } = require('./accounting.service');
    await postSaleJournal({ sale: saved, vehicle: veh, saleTypeName });
  } catch (_) { /* noop contable */ }

  // Si es contado, generar pago y recibo automatico
  try {
    const st = (await dataSource.query('SELECT "Name" FROM ac."SaleType" WHERE "TypeId"=$1', [typeId]))[0];
    const isContado = st && String(st.Name || '').toUpperCase().includes('CONTADO');
    if (isContado) {
      const methodId = await getDefaultCashMethodId();
      if (methodId) {
        await addPayment(saved.SaleId, {
          Fecha: saved.Fecha,
          Monto: precio,
          MethodId: methodId,
          Nota: 'Pago contado automatico',
          NumeroRecibo: generateReceiptNumber('RC'),
        });
      }
    }
  } catch (_) { /* noop */ }

  return saved;
}

// Obtener venta puntual
async function getSale(id) {
  return saleRepo().findOne({ where: { SaleId: id } });
}

// Listar ventas con cliente opcionalmente filtrado por vehiculo
async function listSales({ vehicleId } = {}) {
  const params = [];
  let where = '';
  if (vehicleId) {
    where = 'WHERE s."VehicleId" = $1';
    params.push(vehicleId);
  }
  return dataSource.query(
    `SELECT s.*, c."Name" AS "ClientName"
     FROM ac."Sale" s
     LEFT JOIN ac."Client" c ON c."ClientId" = s."ClientId"
     ${where}
     ORDER BY s."Fecha" DESC`,
    params
  );
}

// Calcular balance de una venta (precio, pagos, saldo)
async function getSaleBalance(saleId) {
  if (!isUuid(saleId)) throw badRequest('Id invalido');
  const sale = await getSale(saleId);
  if (!sale) throw badRequest('Venta no existe');
  const rows = await dataSource.query('SELECT COALESCE(SUM("Monto"),0) AS total FROM ac."Payment" WHERE "SaleId"=$1', [saleId]);
  const totalPagos = rows[0] ? Number(rows[0].total) : 0;
  const saldo = Number(sale.Precio) - totalPagos;
  return { saleId, precio: Number(sale.Precio), totalPagos, saldo };
}

// Agregar pago a venta + asiento contable
async function addPayment(saleId, { Fecha, Monto, MethodId, Nota, NumeroRecibo }) {
  if (!isUuid(saleId)) throw badRequest('Id invalido');
  const sale = await getSale(saleId);
  if (!sale) throw badRequest('Venta no existe');
  const monto = Number(Monto);
  if (!Number.isFinite(monto) || monto <= 0) throw badRequest('Monto invalido');
  const methodId = Number(MethodId);
  if (!Number.isInteger(methodId)) throw badRequest('MethodId invalido');
  const d = Fecha ? new Date(Fecha) : new Date();
  if (Number.isNaN(d.getTime())) throw badRequest('Fecha invalida');
  if (NumeroRecibo && String(NumeroRecibo).length > 120) throw badRequest('Numero de recibo demasiado largo');
  const receipt = NumeroRecibo && String(NumeroRecibo).trim().length ? String(NumeroRecibo).trim() : generateReceiptNumber('RC');
  const entity = paymentRepo().create({
    SaleId: saleId,
    Fecha: d.toISOString(),
    Monto: monto,
    MethodId: methodId,
    Nota: Nota || null,
    NumeroRecibo: receipt,
  });
  const saved = await paymentRepo().save(entity);
  try {
    const pm = (await dataSource.query('SELECT "AccountId" FROM ac."PaymentMethod" WHERE "MethodId"=$1', [methodId]))[0];
    let methodAccountId = pm?.AccountId;
    if (!methodAccountId) {
      // fallback a efectivo si no hay cuenta configurada en el metodo
      const { getSystemAccount } = require('./accounting.service');
      methodAccountId = await getSystemAccount('CASH');
    }
    const { postPaymentJournal } = require('./accounting.service');
    await postPaymentJournal({ payment: saved, sale, methodAccountId });
  } catch (_) { /* noop contable */ }
  return getSaleBalance(saleId);
}

module.exports = { createSale, getSale, listSales, addPayment, getSaleBalance };
