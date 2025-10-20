/*
 Autos Castellón - Base de Datos (SQL Server)
 Esquema sin datos semilla. Ejecutar en SSMS antes de seeds.sql
*/

-- Opcional: ajusta collation si lo deseas, p.ej. Modern_Spanish_CI_AS
IF DB_ID(N'AutosCastellon') IS NULL
BEGIN
  CREATE DATABASE [AutosCastellon];
END
GO

USE [AutosCastellon];
GO

-- Namespace opcional para organizar objetos
IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = N'ac')
  EXEC('CREATE SCHEMA ac');
GO

/* Catálogos (lookups) */
IF OBJECT_ID('ac.Role','U') IS NULL
CREATE TABLE ac.Role (
  RoleId       INT IDENTITY(1,1) PRIMARY KEY,
  Name         NVARCHAR(50) NOT NULL UNIQUE
);

IF OBJECT_ID('ac.VehicleStatus','U') IS NULL
CREATE TABLE ac.VehicleStatus (
  StatusId     SMALLINT IDENTITY(1,1) PRIMARY KEY,
  Name         NVARCHAR(20) NOT NULL UNIQUE
);

IF OBJECT_ID('ac.SaleType','U') IS NULL
CREATE TABLE ac.SaleType (
  TypeId       SMALLINT IDENTITY(1,1) PRIMARY KEY,
  Name         NVARCHAR(20) NOT NULL UNIQUE
);

IF OBJECT_ID('ac.PaymentMethod','U') IS NULL
CREATE TABLE ac.PaymentMethod (
  MethodId     SMALLINT IDENTITY(1,1) PRIMARY KEY,
  Name         NVARCHAR(20) NOT NULL UNIQUE
);

IF OBJECT_ID('ac.ExpenseCategory','U') IS NULL
CREATE TABLE ac.ExpenseCategory (
  CategoryId   SMALLINT IDENTITY(1,1) PRIMARY KEY,
  Name         NVARCHAR(50) NOT NULL UNIQUE
);
GO

/* Entidades principales */
IF OBJECT_ID('ac.[User]','U') IS NULL
CREATE TABLE ac.[User] (
  UserId        UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID() PRIMARY KEY,
  Username      NVARCHAR(50) NOT NULL UNIQUE,
  PasswordHash  NVARCHAR(200) NOT NULL,
  RoleId        INT NOT NULL FOREIGN KEY REFERENCES ac.Role(RoleId),
  IsActive      BIT NOT NULL DEFAULT(1),
  CreatedAt     DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME()
);

IF OBJECT_ID('ac.Client','U') IS NULL
CREATE TABLE ac.Client (
  ClientId     UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID() PRIMARY KEY,
  Name         NVARCHAR(120) NOT NULL,
  DocId        NVARCHAR(40) NULL,
  Phone        NVARCHAR(30) NULL,
  Email        NVARCHAR(120) NULL,
  CreatedAt    DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME()
);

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
  StatusId      SMALLINT NOT NULL FOREIGN KEY REFERENCES ac.VehicleStatus(StatusId),
  FechaIngreso  DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  CONSTRAINT CK_Vehicle_Anio CHECK (Anio BETWEEN 1970 AND YEAR(GETDATE()) + 1),
  CONSTRAINT CK_Vehicle_Costos CHECK (Costo >= 0 AND (PrecioVenta IS NULL OR PrecioVenta >= 0) AND Impuestos >= 0)
);

-- Unicidad filtrada: VIN y Placa únicos cuando no sean NULL
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Vehicle_VIN' AND object_id = OBJECT_ID('ac.Vehicle'))
  CREATE UNIQUE INDEX UX_Vehicle_VIN ON ac.Vehicle(VIN) WHERE VIN IS NOT NULL;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Vehicle_Placa' AND object_id = OBJECT_ID('ac.Vehicle'))
  CREATE UNIQUE INDEX UX_Vehicle_Placa ON ac.Vehicle(Placa) WHERE Placa IS NOT NULL;

IF OBJECT_ID('ac.Purchase','U') IS NULL
CREATE TABLE ac.Purchase (
  PurchaseId    UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID() PRIMARY KEY,
  VehicleId     UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES ac.Vehicle(VehicleId),
  Fecha         DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  Proveedor     NVARCHAR(120) NULL,
  CostoTotal    DECIMAL(18,2) NOT NULL,
  Notas         NVARCHAR(500) NULL,
  CONSTRAINT CK_Purchase_Costo CHECK (CostoTotal >= 0)
);

IF OBJECT_ID('ac.Sale','U') IS NULL
CREATE TABLE ac.Sale (
  SaleId        UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID() PRIMARY KEY,
  VehicleId     UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES ac.Vehicle(VehicleId),
  Fecha         DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
  Precio        DECIMAL(18,2) NOT NULL,
  TypeId        SMALLINT NOT NULL FOREIGN KEY REFERENCES ac.SaleType(TypeId),
  ClientId      UNIQUEIDENTIFIER NULL FOREIGN KEY REFERENCES ac.Client(ClientId),
  VendedorId    UNIQUEIDENTIFIER NULL FOREIGN KEY REFERENCES ac.[User](UserId),
  Observaciones NVARCHAR(500) NULL,
  CONSTRAINT CK_Sale_Precio CHECK (Precio >= 0)
);

-- Un vehículo no debería tener más de una venta activa
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Sale_Vehicle' AND object_id = OBJECT_ID('ac.Sale'))
  CREATE UNIQUE INDEX UX_Sale_Vehicle ON ac.Sale(VehicleId);

IF OBJECT_ID('ac.Payment','U') IS NULL
CREATE TABLE ac.Payment (
  PaymentId     UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID() PRIMARY KEY,
  SaleId        UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES ac.Sale(SaleId),
  Fecha         DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
  Monto         DECIMAL(18,2) NOT NULL,
  MethodId      SMALLINT NOT NULL FOREIGN KEY REFERENCES ac.PaymentMethod(MethodId),
  Nota          NVARCHAR(300) NULL,
  CONSTRAINT CK_Payment_Monto CHECK (Monto > 0)
);

IF OBJECT_ID('ac.Expense','U') IS NULL
CREATE TABLE ac.Expense (
  ExpenseId     UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID() PRIMARY KEY,
  VehicleId     UNIQUEIDENTIFIER NULL FOREIGN KEY REFERENCES ac.Vehicle(VehicleId),
  Fecha         DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
  Monto         DECIMAL(18,2) NOT NULL,
  CategoryId    SMALLINT NOT NULL FOREIGN KEY REFERENCES ac.ExpenseCategory(CategoryId),
  Nota          NVARCHAR(300) NULL,
  CONSTRAINT CK_Expense_Monto CHECK (Monto > 0)
);

IF OBJECT_ID('ac.AuditLog','U') IS NULL
CREATE TABLE ac.AuditLog (
  AuditLogId   BIGINT IDENTITY(1,1) PRIMARY KEY,
  UserId       UNIQUEIDENTIFIER NULL FOREIGN KEY REFERENCES ac.[User](UserId),
  Action       NVARCHAR(50) NOT NULL,
  Entity       NVARCHAR(50) NOT NULL,
  EntityId     UNIQUEIDENTIFIER NULL,
  DataBefore   NVARCHAR(MAX) NULL, -- JSON opcional
  DataAfter    NVARCHAR(MAX) NULL, -- JSON opcional
  Ip           NVARCHAR(45) NULL,
  CreatedAt    DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

/* Índices útiles */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_Purchase_VehicleId' AND object_id=OBJECT_ID('ac.Purchase'))
  CREATE INDEX IX_Purchase_VehicleId ON ac.Purchase(VehicleId, Fecha);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_Sale_Fecha' AND object_id=OBJECT_ID('ac.Sale'))
  CREATE INDEX IX_Sale_Fecha ON ac.Sale(Fecha);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_Payment_SaleId' AND object_id=OBJECT_ID('ac.Payment'))
  CREATE INDEX IX_Payment_SaleId ON ac.Payment(SaleId, Fecha);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_Expense_VehicleId' AND object_id=OBJECT_ID('ac.Expense'))
  CREATE INDEX IX_Expense_VehicleId ON ac.Expense(VehicleId, Fecha);
GO

/* Vistas de apoyo */
IF OBJECT_ID('ac.vw_SaleBalance','V') IS NOT NULL
  DROP VIEW ac.vw_SaleBalance;
GO
CREATE VIEW ac.vw_SaleBalance AS
SELECT
  s.SaleId,
  s.VehicleId,
  s.Fecha,
  s.Precio AS PrecioVenta,
  ISNULL(SUM(p.Monto), 0) AS TotalPagos,
  (s.Precio - ISNULL(SUM(p.Monto), 0)) AS Saldo
FROM ac.Sale s
LEFT JOIN ac.Payment p ON p.SaleId = s.SaleId
GROUP BY s.SaleId, s.VehicleId, s.Fecha, s.Precio;
GO

IF OBJECT_ID('ac.vw_VehicleProfit','V') IS NOT NULL
  DROP VIEW ac.vw_VehicleProfit;
GO
CREATE VIEW ac.vw_VehicleProfit AS
SELECT
  v.VehicleId,
  v.Marca,
  v.Modelo,
  v.Anio,
  v.Costo,
  s.Precio AS PrecioVenta,
  ISNULL(ge.TotalGastos, 0) AS Gastos,
  (ISNULL(s.Precio,0) - v.Costo - ISNULL(ge.TotalGastos,0)) AS Margen
FROM ac.Vehicle v
LEFT JOIN ac.Sale s ON s.VehicleId = v.VehicleId
LEFT JOIN (
  SELECT VehicleId, SUM(Monto) AS TotalGastos
  FROM ac.Expense
  GROUP BY VehicleId
) ge ON ge.VehicleId = v.VehicleId
WHERE EXISTS (SELECT 1 FROM ac.Sale sx WHERE sx.VehicleId = v.VehicleId);
GO

