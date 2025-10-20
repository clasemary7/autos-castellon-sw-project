const path = require('path');
const { DataSource } = require('typeorm');

const trusted = String(process.env.DB_TRUSTED_CONNECTION || 'false').toLowerCase() === 'true';

const base = {
  type: 'mssql',
  schema: 'ac',
  synchronize: false,
  logging: false,
  entities: [path.join(__dirname, '..', 'entities', '*.js')],
  migrations: [path.join(__dirname, '..', 'migrations', '*.js')],
};

if (trusted) {
  const serverEnv = process.env.DB_SERVER || 'localhost\\SQLEXPRESS';
  const driver = process.env.DB_ODBC_DRIVER || '{ODBC Driver 17 for SQL Server}';
  const database = process.env.DB_NAME || 'AutosCastellon';
  const parts = serverEnv.split('\\');
  const host = parts[0];
  const instance = parts[1];
  // Satisface el validador de config del driver (server requerido)
  base.host = host;
  if (instance) base.instanceName = instance;
  base.database = database;
  base.extra = {
    driver: require('msnodesqlv8'),
    connectionString: `Driver=${driver};Server=${serverEnv};Database=${database};Trusted_Connection=Yes;Encrypt=no;TrustServerCertificate=Yes;`,
  };
} else {
  base.host = process.env.DB_HOST || 'localhost';
  // Conectar por host:puerto y no por instancia
  const portEnv = (process.env.DB_PORT || '1433').trim();
  base.port = parseInt(portEnv, 10);
  base.instanceName = undefined;
  base.username = process.env.DB_USER || 'sa';
  base.password = process.env.DB_PASSWORD || '';
  base.database = process.env.DB_NAME || 'AutosCastellon';
  base.domain = process.env.DB_DOMAIN || undefined;
  base.options = {
    encrypt: String(process.env.DB_ENCRYPT || 'false').toLowerCase() === 'true',
    trustServerCertificate: true,
  };
  base.extra = { trustServerCertificate: true };
}

const dataSource = new DataSource(base);

module.exports = { dataSource };
