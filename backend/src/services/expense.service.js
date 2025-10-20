const { dataSource } = require('../db/data-source');

function repo() {
  return dataSource.getRepository('Expense');
}

async function listExpenses({ skip = 0, take = 50, vehicleId, from, to } = {}) {
  const qb = repo().createQueryBuilder('e').orderBy('e.Fecha', 'DESC');
  if (vehicleId) qb.andWhere('e.VehicleId = @0', { 0: vehicleId });
  if (from) qb.andWhere('e.Fecha >= @1', { 1: from });
  if (to) qb.andWhere('e.Fecha <= @2', { 2: to });
  qb.skip(skip).take(take);
  return qb.getMany();
}

async function getExpense(id) {
  return repo().findOne({ where: { ExpenseId: id } });
}

async function createExpense(payload) {
  const entity = repo().create(payload);
  return repo().save(entity);
}

async function updateExpense(id, payload) {
  await repo().update({ ExpenseId: id }, payload);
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
};

