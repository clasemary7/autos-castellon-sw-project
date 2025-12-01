require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { dataSource } = require('../db/data-source');

async function main() {
  await dataSource.initialize();
  const queryRunner = dataSource.createQueryRunner();
  try {
    const sqlPath = path.join(__dirname, '..', '..', '..', 'docs', 'postgres', 'seeds_demo_full.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    console.log('Ejecutando seeds desde', sqlPath);
    await queryRunner.query(sql);
    console.log('Seeds aplicadas correctamente.');
  } finally {
    await queryRunner.release();
    await dataSource.destroy();
  }
}

main().catch(async (err) => {
  console.error('Seed de base falló:', err);
  if (dataSource.isInitialized) {
    await dataSource.destroy();
  }
  process.exit(1);
});
