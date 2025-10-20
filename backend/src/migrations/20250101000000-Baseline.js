module.exports = class Baseline20250101000000 {
  name = 'Baseline20250101000000'

  async up(queryRunner) {
    // Baseline migration. Esquema creado vía scripts SQL en docs/sqlserver.
    // Mantener como punto inicial para futuras migraciones gestionadas por TypeORM.
    // Ejemplo de comprobación mínima (no destructiva):
    // await queryRunner.query("IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = 'ac') EXEC('CREATE SCHEMA ac')");
  }

  async down(_queryRunner) {
    // No revert
  }
}

