const { dataSource } = require('../db/data-source');
const { parseLocalDateTime, toLocalDateTime } = require('../utils/date');

function badRequest(message) {
  const e = new Error(message || 'Datos invalidos');
  e.status = 400;
  return e;
}

function isUuid(v) {
  return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function saleRepo(manager) { return (manager || dataSource).getRepository('Sale'); }
function paymentRepo(manager) { return (manager || dataSource).getRepository('Payment'); }

function generateReceiptNumber(prefix = 'RC') {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${date}-${rand}`;
}

async function getDefaultCashMethodId() {
  const row = (await dataSource.query('SELECT "MethodId" FROM ac."PaymentMethod" WHERE UPPER("Name") LIKE $1 LIMIT 1', ['EFECTIVO%']))[0];
  if (row) return Number(row.MethodId);
  const any = (await dataSource.query('SELECT "MethodId" FROM ac."PaymentMethod" ORDER BY "MethodId" ASC LIMIT 1'))[0];
  return any ? Number(any.MethodId) : null;
}

async function createSale({ VehicleId, Fecha, Precio, TypeId, ClientId, VendedorId, Observaciones }) {
  if (!isUuid(VehicleId)) throw badRequest('VehicleId invalido');
  const precio = Number(Precio);
  if (!Number.isFinite(precio) || precio <= 0) throw badRequest('Precio invalido');
  const typeId = Number(TypeId);
  if (!Number.isInteger(typeId)) throw badRequest('TypeId invalido');
  if (ClientId && !isUuid(ClientId)) throw badRequest('ClientId invalido');
  if (VendedorId && !isUuid(VendedorId)) throw badRequest('VendedorId invalido');
  const d = parseLocalDateTime(Fecha || new Date());
  if (Number.isNaN(d.getTime())) throw badRequest('Fecha invalida');

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();
  try {
    const entity = saleRepo(queryRunner.manager).create({
      VehicleId,
      Fecha: toLocalDateTime(d),
      Precio: precio,
      TypeId: typeId,
      ClientId: ClientId || null,
      VendedorId: VendedorId || null,
      Observaciones: Observaciones || null,
    });
    const saved = await saleRepo(queryRunner.manager).save(entity);

    try {
      const rows = await queryRunner.query('SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"=$1', ['VENDIDO']);
      if (rows && rows[0]) {
        await queryRunner.query('UPDATE ac."Vehicle" SET "StatusId"=$1 WHERE "VehicleId"=$2', [rows[0].StatusId, VehicleId]);
      }
    } catch (_) { /* noop */ }

    const veh = (await queryRunner.query('SELECT "Marca","Modelo","Costo" FROM ac."Vehicle" WHERE "VehicleId"=$1', [VehicleId]))[0] || null;
    const st = (await queryRunner.query('SELECT "Name" FROM ac."SaleType" WHERE "TypeId"=$1', [typeId]))[0];
    const saleTypeName = st ? st.Name : '';
    const { postSaleJournal } = require('./accounting.service');
    await postSaleJournal({ sale: { ...saved, __queryRunner: queryRunner }, vehicle: veh, saleTypeName });

    // Si es contado, generar pago y recibo automatico
    const isContado = st && String(st.Name || '').toUpperCase().includes('CONTADO');
    if (isContado) {
      const methodId = await getDefaultCashMethodId();
      if (methodId) {
        await addPayment(saved.SaleId, {
          Fecha: toLocalDateTime(d),
          Monto: precio,
          MethodId: methodId,
          Nota: 'Pago contado automatico',
          NumeroRecibo: generateReceiptNumber('RC'),
          __queryRunner: queryRunner,
          __skipBalance: true,
          __sale: saved,
        });
      }
    }

    await queryRunner.commitTransaction();
    return saved;
  } catch (e) {
    await queryRunner.rollbackTransaction();
    throw e;
  } finally {
    await queryRunner.release();
  }
}

async function getSale(id) {
  return saleRepo().findOne({ where: { SaleId: id } });
}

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

async function getSaleBalance(saleId) {
  if (!isUuid(saleId)) throw badRequest('Id invalido');
  const sale = await getSale(saleId);
  if (!sale) throw badRequest('Venta no existe');
  const rows = await dataSource.query('SELECT COALESCE(SUM("Monto"),0) AS total FROM ac."Payment" WHERE "SaleId"=$1', [saleId]);
  const totalPagos = rows[0] ? Number(rows[0].total) : 0;
  const saldo = Number(sale.Precio) - totalPagos;
  return { saleId, precio: Number(sale.Precio), totalPagos, saldo };
}

async function addPayment(saleId, { Fecha, Monto, MethodId, Nota, NumeroRecibo, __queryRunner, __skipBalance, __sale }) {
  if (!isUuid(saleId)) throw badRequest('Id invalido');
  const sale = __sale || await getSale(saleId);
  if (!sale) throw badRequest('Venta no existe');
  const monto = Number(Monto);
  if (!Number.isFinite(monto) || monto <= 0) throw badRequest('Monto invalido');
  const methodId = Number(MethodId);
  if (!Number.isInteger(methodId)) throw badRequest('MethodId invalido');
  const d = parseLocalDateTime(Fecha || new Date());
  if (Number.isNaN(d.getTime())) throw badRequest('Fecha invalida');
  if (NumeroRecibo && String(NumeroRecibo).length > 120) throw badRequest('Numero de recibo demasiado largo');
  const receipt = NumeroRecibo && String(NumeroRecibo).trim().length ? String(NumeroRecibo).trim() : generateReceiptNumber('RC');
  const manager = __queryRunner ? __queryRunner.manager : null;

  const entity = paymentRepo(manager).create({
    SaleId: saleId,
    Fecha: toLocalDateTime(d),
    Monto: monto,
    MethodId: methodId,
    Nota: Nota || null,
    NumeroRecibo: receipt,
  });
  const saved = await paymentRepo(manager).save(entity);
  const q = __queryRunner ? __queryRunner.query.bind(__queryRunner) : dataSource.query.bind(dataSource);
  const pm = (await q('SELECT "AccountId" FROM ac."PaymentMethod" WHERE "MethodId"=$1', [methodId]))[0];
  let methodAccountId = pm?.AccountId;
  if (!methodAccountId) {
    const { getSystemAccount } = require('./accounting.service');
    methodAccountId = await getSystemAccount('CASH');
  }
  const { postPaymentJournal } = require('./accounting.service');
  await postPaymentJournal({ payment: { ...saved, __queryRunner }, sale, methodAccountId });

  if (__skipBalance) return saved;
  return getSaleBalance(saleId);
}

module.exports = { createSale, getSale, listSales, addPayment, getSaleBalance };
