const { dataSource } = require('../db/data-source');

function badRequest(message) {
  const e = new Error(message || 'Datos inválidos');
  e.status = 400;
  return e;
}

function isUuid(v) {
  return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

async function normalizeAndValidate(payload, { skipExistChecks = false } = {}) {
  if (!payload || typeof payload !== 'object') throw badRequest('Cuerpo requerido');

  const out = {
    VehicleId: payload.VehicleId || null,
    Fecha: payload.Fecha,
    Monto: payload.Monto,
    CategoryId: payload.CategoryId,
    Nota: payload.Nota || null,
  };

  if (!out.Fecha) throw badRequest('Fecha requerida');
  const d = new Date(out.Fecha);
  if (Number.isNaN(d.getTime())) throw badRequest('Fecha inválida');
  out.Fecha = d.toISOString().slice(0, 10);

  const monto = Number(out.Monto);
  if (!Number.isFinite(monto) || monto <= 0) throw badRequest('Monto debe ser > 0');
  out.Monto = monto;

  const catId = Number(out.CategoryId);
  if (!Number.isInteger(catId)) throw badRequest('CategoryId requerido');
  out.CategoryId = catId;

  if (out.VehicleId != null && out.VehicleId !== '') {
    if (!isUuid(out.VehicleId)) throw badRequest('VehicleId inválido');
  } else {
    out.VehicleId = null;
  }

  if (!skipExistChecks) {
    const ds = dataSource;
    const catRows = await ds.query('SELECT 1 FROM ac."ExpenseCategory" WHERE "CategoryId"=$1', [out.CategoryId]);
    if (!catRows || catRows.length === 0) throw badRequest('CategoryId no existe');
    if (out.VehicleId) {
      const vehRows = await ds.query('SELECT 1 FROM ac."Vehicle" WHERE "VehicleId"=$1', [out.VehicleId]);
      if (!vehRows || vehRows.length === 0) throw badRequest('VehicleId no existe');
    }
  }

  if (out.Nota && String(out.Nota).length > 300) throw badRequest('Nota demasiado larga');

  return out;
}

function repo() {
  return dataSource.getRepository('Expense');
}

async function listExpenses({ skip = 0, take = 50, vehicleId, from, to, categoryId } = {}) {
  const qb = repo().createQueryBuilder('e').orderBy('e.Fecha', 'DESC');
  if (vehicleId) qb.andWhere('e.VehicleId = :vehicleId', { vehicleId });
  if (from) qb.andWhere('e.Fecha >= :from', { from });
  if (to) qb.andWhere('e.Fecha <= :to', { to });
  if (categoryId) qb.andWhere('e.CategoryId = :categoryId', { categoryId });
  qb.skip(skip).take(Math.min(take, 200));
  return qb.getMany();
}

async function summarizeByVehicle({ from, to, categoryId } = {}) {
  const ds = dataSource;
  const values = [];
  let where = '1=1';
  let i = 1;
  if (from) { where += ` AND e."Fecha" >= $${i++}`; values.push(from); }
  if (to) { where += ` AND e."Fecha" <= $${i++}`; values.push(to); }
  if (categoryId) { where += ` AND e."CategoryId" = $${i++}`; values.push(Number(categoryId)); }
  const sql = `
    SELECT e."VehicleId", COALESCE(SUM(e."Monto"),0) AS total,
           v."Marca", v."Modelo"
    FROM ac."Expense" e
    LEFT JOIN ac."Vehicle" v ON v."VehicleId" = e."VehicleId"
    WHERE ${where}
    GROUP BY e."VehicleId", v."Marca", v."Modelo"
    ORDER BY total DESC NULLS LAST
  `;
  return ds.query(sql, values);
}

async function getExpense(id) {
  return repo().findOne({ where: { ExpenseId: id } });
}

async function createExpense(payload) {
  const norm = await normalizeAndValidate(payload);
  const entity = repo().create(norm);
  const saved = await repo().save(entity);
  // Asiento contable
  try {
    const row = (await dataSource.query('SELECT "AccountId" FROM ac."ExpenseCategory" WHERE "CategoryId"=$1', [norm.CategoryId]))[0];
    const categoryAccountId = row?.AccountId;
    if (categoryAccountId) {
      const { postExpenseJournal } = require('./accounting.service');
      await postExpenseJournal({ expense: saved, categoryAccountId });
    }
  } catch (_) { /* noop contable */ }
  return saved;
}

async function updateExpense(id, payload) {
  if (!isUuid(id)) throw badRequest('Id inválido');
  const norm = await normalizeAndValidate(payload);
  await repo().update({ ExpenseId: id }, norm);
  return getExpense(id);
}

async function removeExpense(id) {
  await repo().delete({ ExpenseId: id });
}

module.exports = {
  listExpenses,
  getExpense,
  createExpense,
  updateExpense,
  removeExpense,
  summarizeByVehicle,
  _normalizeAndValidate: normalizeAndValidate,
};

