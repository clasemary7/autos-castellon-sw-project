const bcrypt = require('bcryptjs');
const { dataSource } = require('../db/data-source');

function userRepo() {
  return dataSource.getRepository('User');
}

function roleRepo() {
  return dataSource.getRepository('Role');
}

async function createUser({ username, password, roleName }) {
  if (!username || !password || !roleName) {
    const e = new Error('Parametros incompletos');
    e.status = 400;
    throw e;
  }
  const existing = await userRepo().findOne({ where: { Username: username } });
  if (existing) {
    const e = new Error('Usuario ya existe');
    e.status = 409;
    throw e;
  }
  const role = await roleRepo().findOne({ where: { Name: roleName } });
  if (!role) {
    const e = new Error('Rol no válido');
    e.status = 400;
    throw e;
  }
  const hash = await bcrypt.hash(password, 10);
  const entity = userRepo().create({ Username: username, PasswordHash: hash, IsActive: true, role });
  const saved = await userRepo().save(entity);
  return { id: saved.UserId, username: saved.Username, role: role.Name };
}

async function listUsers() {
  const users = await userRepo().find({ select: ['UserId', 'Username'], relations: ['role'] });
  return users.map(u => ({ id: u.UserId, username: u.Username, role: u.role?.Name }));
}

module.exports = { createUser, listUsers };

