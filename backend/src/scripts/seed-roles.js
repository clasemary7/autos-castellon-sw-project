require('dotenv').config();
const { dataSource } = require('../db/data-source');

async function main() {
  await dataSource.initialize();
  const repo = dataSource.getRepository('Role');
  const roles = ['Dueño', 'Vendedor', 'Contador'];

  for (const name of roles) {
    let role = await repo.findOne({ where: { Name: name } });
    if (!role) {
      role = repo.create({ Name: name });
      await repo.save(role);
      console.log(`Rol creado: ${name}`);
    }
  }

  await dataSource.destroy();
  console.log('Roles listos.');
}

main().catch(async (err) => {
  console.error('Seed de roles falló:', err);
  if (dataSource.isInitialized) await dataSource.destroy();
  process.exit(1);
});
