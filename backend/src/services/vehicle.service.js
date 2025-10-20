const { dataSource } = require('../db/data-source');

function repo() {
  return dataSource.getRepository('Vehicle');
}

async function listVehicles({ skip = 0, take = 50 } = {}) {
  return repo().find({ skip, take, order: { FechaIngreso: 'DESC' } });
}

async function getVehicle(id) {
  return repo().findOne({ where: { VehicleId: id } });
}

async function createVehicle(payload) {
  const entity = repo().create(payload);
  return repo().save(entity);
}

async function updateVehicle(id, payload) {
  await repo().update({ VehicleId: id }, payload);
  return getVehicle(id);
}

async function removeVehicle(id) {
  await repo().delete({ VehicleId: id });
}

module.exports = {
  listVehicles,
  getVehicle,
  createVehicle,
  updateVehicle,
  removeVehicle,
};

