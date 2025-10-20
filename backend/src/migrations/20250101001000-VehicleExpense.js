module.exports = class VehicleExpense20250101001000 {
  name = 'VehicleExpense20250101001000'

  async up(queryRunner) {
    // Crear tablas si no existen (idempotente). El esquema oficial está en docs/sqlserver/schema.sql
    await queryRunner.query(`
IF OBJECT_ID('ac.Vehicle','U') IS NULL
CREATE TABLE ac.Vehicle (
  VehicleId     UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID() PRIMARY KEY,
  VIN           NVARCHAR(50) NULL,
  Placa         NVARCHAR(20) NULL,
  Marca         NVARCHAR(50) NOT NULL,
  Modelo        NVARCHAR(50) NOT NULL,
  Anio          SMALLINT NOT NULL,
  Color         NVARCHAR(30) NULL,
  Costo         DECIMAL(18,2) NOT NULL CONSTRAINT DF_Vehicle_Costo DEFAULT(0),
  PrecioVenta   DECIMAL(18,2) NULL,
  Impuestos     DECIMAL(18,2) NOT NULL CONSTRAINT DF_Vehicle_Impuestos DEFAULT(0),
  StatusId      SMALLINT NOT NULL,
  FechaIngreso  DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE)
);
`);

    await queryRunner.query(`
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Vehicle_VIN' AND object_id = OBJECT_ID('ac.Vehicle'))
  CREATE UNIQUE INDEX UX_Vehicle_VIN ON ac.Vehicle(VIN) WHERE VIN IS NOT NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Vehicle_Placa' AND object_id = OBJECT_ID('ac.Vehicle'))
  CREATE UNIQUE INDEX UX_Vehicle_Placa ON ac.Vehicle(Placa) WHERE Placa IS NOT NULL;
`);

    await queryRunner.query(`
IF OBJECT_ID('ac.Expense','U') IS NULL
CREATE TABLE ac.Expense (
  ExpenseId     UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID() PRIMARY KEY,
  VehicleId     UNIQUEIDENTIFIER NULL,
  Fecha         DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  Monto         DECIMAL(18,2) NOT NULL,
  CategoryId    SMALLINT NOT NULL,
  Nota          NVARCHAR(300) NULL
);
`);

    await queryRunner.query(`
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_Expense_VehicleId' AND object_id=OBJECT_ID('ac.Expense'))
  CREATE INDEX IX_Expense_VehicleId ON ac.Expense(VehicleId, Fecha);
`);
  }

  async down(_queryRunner) {
    // No revert (la eliminación de tablas no es parte del flujo normal)
  }
}

