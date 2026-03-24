const bcrypt = require('bcryptjs');
const { dataSource } = require('../db/data-source');

async function findUserByUsername(username) {
  const repo = dataSource.getRepository('User');
  return repo.findOne({ where: { Username: username } });
}

async function findUserById(id) {
  const repo = dataSource.getRepository('User');
  return repo.findOne({ where: { UserId: id } });
}

async function validateCredentials(username, password) {
  const user = await findUserByUsername(username);
  if (!user) return { user: null, reason: 'invalid' };
  const ok = await bcrypt.compare(password, user.PasswordHash);
  if (!ok) return { user: null, reason: 'invalid' };
  if (user.IsActive === false) return { user: null, reason: 'disabled' };
  return { user, reason: null };
}

module.exports = {
  findUserByUsername,
  findUserById,
  validateCredentials,
};
