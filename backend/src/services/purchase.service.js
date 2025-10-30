const { dataSource } = require('../db/data-source');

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

async function createPurchase({ VehicleId, Fecha, Proveedor, CostoTotal, Notas }) {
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
    await postPurchaseJournal({ purchase: saved });
  } catch (_) { /* noop contable */ }
  return saved;
}

module.exports = { createPurchase };
