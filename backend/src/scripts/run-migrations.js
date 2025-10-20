require('dotenv').config();
const { dataSource } = require('../db/data-source');

async function run() {
  try {
    await dataSource.initialize();
    const res = await dataSource.runMigrations();
    console.log('Migrations executed:', res.map((m) => m.name));
    await dataSource.destroy();
    process.exit(0);
  } catch (err) {
    console.error('Migration error:', err);
    process.exit(1);
  }
}

run();

