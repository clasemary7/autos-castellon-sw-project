const fs = require('fs');
const path = require('path');

class InitCoreSchema1732318000000 {
  constructor() {
    this.name = 'InitCoreSchema1732318000000';
    this.transaction = false;
  }

  async up(queryRunner) {
    const sqlPath = path.join(__dirname, 'sql', 'init_core_schema.sql');
    let sql = fs.readFileSync(sqlPath, 'utf-8');
    if (sql.charCodeAt(0) === 0xFEFF) sql = sql.slice(1);
    await queryRunner.query(sql);
  }

  async down(queryRunner) {
    await queryRunner.query('DROP SCHEMA IF EXISTS ac CASCADE');
  }
}

module.exports = InitCoreSchema1732318000000;
