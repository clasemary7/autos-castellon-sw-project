require('dotenv').config();
const path = require('path');
const { DataSource } = require('typeorm');

function envString(value, fallback = '') {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return fallback;
  return String(value);
}

const dataSource = new DataSource({
  type: 'postgres',
  host: envString(process.env.PG_HOST, 'localhost'),
  port: parseInt(envString(process.env.PG_PORT, '5432'), 10),
  username: envString(process.env.PG_USER, 'autos_user'),
  password: envString(process.env.PG_PASSWORD, ''),
  database: envString(process.env.PG_DATABASE, 'autoscastellon'),
  schema: 'ac',
  synchronize: false,
  logging: false,
  entities: [path.join(__dirname, '..', 'entities', '*.js')],
  migrations: [path.join(__dirname, '..', 'migrations', '*.js')],
  migrationsTableName: 'typeorm_migrations',
  migrationsTransactionMode: 'none',
});
console.log('PG_USER:', process.env.PG_USER, 'PG_DATABASE:', process.env.PG_DATABASE);

module.exports = { dataSource };
