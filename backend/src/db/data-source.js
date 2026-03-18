require('dotenv').config();
const path = require('path');
const { DataSource } = require('typeorm');

function envString(value, fallback = '') {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function envBool(value, fallback = false) {
  const v = envString(value, '').toLowerCase();
  if (v === 'true' || v === '1' || v === 'yes') return true;
  if (v === 'false' || v === '0' || v === 'no') return false;
  return Boolean(fallback);
}

const sslEnabled = envBool(process.env.PG_SSL, false);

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
  ssl: sslEnabled ? { rejectUnauthorized: false } : false,
});
console.log(
  'PG_HOST:', process.env.PG_HOST,
  'PG_PORT:', process.env.PG_PORT,
  'PG_USER:', process.env.PG_USER,
  'PG_DATABASE:', process.env.PG_DATABASE,
  'PG_SSL:', sslEnabled
);

module.exports = { dataSource };
