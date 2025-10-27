const path = require('path');
const { DataSource } = require('typeorm');

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.PG_HOST || 'localhost',
  port: parseInt(process.env.PG_PORT || '5432', 10),
  username: process.env.PG_USER || 'autos_user',
  password: process.env.PG_PASSWORD || '',
  database: process.env.PG_DATABASE || 'autoscastellon',
  schema: 'ac',
  synchronize: false,
  logging: false,
  entities: [path.join(__dirname, '..', 'entities', '*.js')],
});

module.exports = { dataSource };
