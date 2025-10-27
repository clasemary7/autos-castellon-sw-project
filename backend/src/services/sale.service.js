const { dataSource } = require('../db/data-source');

function badRequest(message) {
  const e = new Error(message || 'Datos inválidos');
  e.status = 400;
  return e;
}

function isUuid(v) {
  return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function saleRepo() { return dataSource.getRepository('Sale'); }
function paymentRepo() { return dataSource.getRepository('Payment'); }

async function createSale({ VehicleId, Fecha, Precio, TypeId, ClientId, VendedorId, Observaciones }) {
  if (!isUuid(VehicleId)) throw badRequest('VehicleId inválido');
  const precio = Number(Precio);
  if (!Number.isFinite(precio) || precio <= 0) throw badRequest('Precio inválido');
  const typeId = Number(TypeId);
  if (!Number.isInteger(typeId)) throw badRequest('TypeId inválido');
  if (ClientId && !isUuid(ClientId)) throw badRequest('ClientId inválido');
  if (VendedorId && !isUuid(VendedorId)) throw badRequest('VendedorId inválido');
  const d = Fecha ? new Date(Fecha) : new Date();
  if (Number.isNaN(d.getTime())) throw badRequest('Fecha inválida');

  const entity = saleRepo().create({ VehicleId, Fecha: d.toISOString(), Precio: precio, TypeId: typeId, ClientId: ClientId || null, VendedorId: VendedorId || null, Observaciones: Observaciones || null });
  const saved = await saleRepo().save(entity);

  // Marcar vehículo como vendido si existe catálogo
  try {
    const rows = await dataSource.query('SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"=$1', ['VENDIDO']);
    if (rows && rows[0]) {
      await dataSource.query('UPDATE ac."Vehicle" SET "StatusId"=$1 WHERE "VehicleId"=$2', [rows[0].StatusId, VehicleId]);
    }
  } catch (_) { /* noop */ }

  return saved;
}

async function getSale(id) {
  return saleRepo().findOne({ where: { SaleId: id } });
}

async function listSales({ vehicleId } = {}) {
  const qb = saleRepo().createQueryBuilder('s').orderBy('s.Fecha', 'DESC');
  if (vehicleId) qb.andWhere('s.VehicleId = :vehicleId', { vehicleId });
  return qb.getMany();
}

async function getSaleBalance(saleId) {
  if (!isUuid(saleId)) throw badRequest('Id inválido');
  const sale = await getSale(saleId);
  if (!sale) throw badRequest('Venta no existe');
  const rows = await dataSource.query('SELECT COALESCE(SUM("Monto"),0) AS total FROM ac."Payment" WHERE "SaleId"=$1', [saleId]);
  const totalPagos = rows[0] ? Number(rows[0].total) : 0;
  const saldo = Number(sale.Precio) - totalPagos;
  return { saleId, precio: Number(sale.Precio), totalPagos, saldo };
}

async function addPayment(saleId, { Fecha, Monto, MethodId, Nota }) {
  if (!isUuid(saleId)) throw badRequest('Id inválido');
  const sale = await getSale(saleId);
  if (!sale) throw badRequest('Venta no existe');
  const monto = Number(Monto);
  if (!Number.isFinite(monto) || monto <= 0) throw badRequest('Monto inválido');
  const methodId = Number(MethodId);
  if (!Number.isInteger(methodId)) throw badRequest('MethodId inválido');
  const d = Fecha ? new Date(Fecha) : new Date();
  if (Number.isNaN(d.getTime())) throw badRequest('Fecha inválida');
  const entity = paymentRepo().create({ SaleId: saleId, Fecha: d.toISOString(), Monto: monto, MethodId: methodId, Nota: Nota || null });
  await paymentRepo().save(entity);
  return getSaleBalance(saleId);
}

module.exports = { createSale, getSale, listSales, addPayment, getSaleBalance };

