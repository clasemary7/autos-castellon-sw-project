require('dotenv').config();
const bcrypt = require('bcryptjs');
const { dataSource } = require('../db/data-source');

async function ensureRole(roleName) {
  const roleRepo = dataSource.getRepository('Role');
  let role = await roleRepo.findOne({ where: { Name: roleName } });
  if (!role) {
    role = roleRepo.create({ Name: roleName });
    await roleRepo.save(role);
  }
  return role;
}

async function ensureUser(username, password, roleName) {
  const userRepo = dataSource.getRepository('User');
  const role = await ensureRole(roleName);

  let user = await userRepo.findOne({ where: { Username: username } });
  const hash = await bcrypt.hash(password, 10);

  if (!user) {
    user = userRepo.create({
      Username: username,
      PasswordHash: hash,
      role,
      IsActive: true,
    });
  } else {
    user.PasswordHash = hash;
    user.role = role;
    user.IsActive = true;
  }
  await userRepo.save(user);
}

async function main() {
  await dataSource.initialize();
  // Asegura que roles existan antes de crear usuarios
  await ensureRole('Dueño');
  await ensureRole('Vendedor');
  await ensureRole('Contador');

  await ensureUser('admin', 'admin123', 'Dueño');
  await ensureUser('vendedor', 'vendedor123', 'Vendedor');
  await ensureUser('contador', 'contador123', 'Contador');

  await dataSource.destroy();
  console.log('Usuarios seed creados/actualizados: admin, vendedor, contador.');
}

main().catch(async (err) => {
  console.error('Seed de usuarios falló:', err);
  if (dataSource.isInitialized) await dataSource.destroy();
  process.exit(1);
});
