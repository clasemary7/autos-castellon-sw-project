const bcrypt = require('bcryptjs');
const { dataSource } = require('../db/data-source');

function userRepo() {
  return dataSource.getRepository('User');
}

function roleRepo() {
  return dataSource.getRepository('Role');
}

async function createUser({ username, password, roleName }) {
  const normalizedUsername = typeof username === 'string' ? username.trim() : '';

  if (!normalizedUsername || !password || !roleName) {
    const e = new Error('Parametros incompletos');
    e.status = 400;
    throw e;
  }
  const existing = await dataSource.query(
    'SELECT 1 FROM ac."User" WHERE LOWER("Username") = LOWER($1) LIMIT 1',
    [normalizedUsername]
  );
  if (existing.length) {
    const e = new Error('El usuario ya existe');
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
  const entity = userRepo().create({ Username: normalizedUsername, PasswordHash: hash, IsActive: true, role });
  const saved = await userRepo().save(entity);
  return { id: saved.UserId, username: saved.Username, role: role.Name };
}

async function listUsers() {
  const users = await userRepo().find({ select: ['UserId', 'Username', 'IsActive'], relations: ['role'] });
  return users.map((u) => ({
    id: u.UserId,
    username: u.Username,
    role: u.role?.Name,
    isActive: u.IsActive !== false,
  }));
}

async function setUserActive({ userId, isActive }) {
  const user = await userRepo().findOne({ where: { UserId: userId }, relations: ['role'] });
  if (!user) {
    const e = new Error('Usuario no encontrado');
    e.status = 404;
    throw e;
  }
  if (user.Username?.trim().toLowerCase() === 'admin' && isActive === false) {
    const e = new Error('El usuario admin no puede ser deshabilitado');
    e.status = 400;
    throw e;
  }
  user.IsActive = Boolean(isActive);
  const saved = await userRepo().save(user);
  return {
    id: saved.UserId,
    username: saved.Username,
    role: saved.role?.Name,
    isActive: saved.IsActive !== false,
  };
}

async function updateUser({ userId, username, password, roleName }) {
  const user = await userRepo().findOne({ where: { UserId: userId }, relations: ['role'] });
  if (!user) {
    const e = new Error('Usuario no encontrado');
    e.status = 404;
    throw e;
  }

  if (user.Username?.trim().toLowerCase() === 'admin') {
    const e = new Error('El usuario admin no puede ser editado');
    e.status = 400;
    throw e;
  }

  const normalizedUsername = typeof username === 'string' ? username.trim() : '';
  if (!normalizedUsername || !roleName) {
    const e = new Error('Parametros incompletos');
    e.status = 400;
    throw e;
  }

  const existing = await dataSource.query(
    'SELECT 1 FROM ac."User" WHERE LOWER("Username") = LOWER($1) AND "UserId" <> $2::uuid LIMIT 1',
    [normalizedUsername, userId]
  );
  if (existing.length) {
    const e = new Error('El usuario ya existe');
    e.status = 409;
    throw e;
  }

  const role = await roleRepo().findOne({ where: { Name: roleName } });
  if (!role) {
    const e = new Error('Rol no válido');
    e.status = 400;
    throw e;
  }

  user.Username = normalizedUsername;
  user.role = role;
  if (typeof password === 'string' && password.trim()) {
    user.PasswordHash = await bcrypt.hash(password, 10);
  }

  const saved = await userRepo().save(user);
  return {
    id: saved.UserId,
    username: saved.Username,
    role: saved.role?.Name,
    isActive: saved.IsActive !== false,
  };
}

module.exports = { createUser, listUsers, setUserActive, updateUser };

