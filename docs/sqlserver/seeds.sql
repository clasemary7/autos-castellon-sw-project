/*
 Autos Castellón - Datos semilla (SQL Server)
 Ejecutar después de schema.sql
*/

USE [AutosCastellon];
GO

/* Catálogos */
IF NOT EXISTS (SELECT 1 FROM ac.Role)
BEGIN
  INSERT INTO ac.Role(Name) VALUES (N'Dueño'), (N'Contador'), (N'Vendedor');
END

IF NOT EXISTS (SELECT 1 FROM ac.VehicleStatus)
BEGIN
  INSERT INTO ac.VehicleStatus(Name) VALUES (N'DISPONIBLE'), (N'VENDIDO'), (N'RESERVADO');
END

IF NOT EXISTS (SELECT 1 FROM ac.SaleType)
BEGIN
  INSERT INTO ac.SaleType(Name) VALUES (N'CONTADO'), (N'CRÉDITO');
END

IF NOT EXISTS (SELECT 1 FROM ac.PaymentMethod)
BEGIN
  INSERT INTO ac.PaymentMethod(Name) VALUES (N'EFECTIVO'), (N'TRANSFERENCIA'), (N'TARJETA'), (N'DEPÓSITO');
END

IF NOT EXISTS (SELECT 1 FROM ac.ExpenseCategory)
BEGIN
  INSERT INTO ac.ExpenseCategory(Name) VALUES (N'TRAMITES'), (N'MANTENIMIENTO'), (N'REPARACIÓN'), (N'LAVADO'), (N'OTROS');
END

/* Usuario admin inicial (hash bcrypt de "password" de ejemplo)
   Nota: genera el hash real desde tu backend y reemplázalo en producción.
*/
IF NOT EXISTS (SELECT 1 FROM ac.[User] WHERE Username = N'admin')
BEGIN
  DECLARE @AdminRoleId INT = (SELECT RoleId FROM ac.Role WHERE Name = N'Dueño');
  INSERT INTO ac.[User](Username, PasswordHash, RoleId)
  VALUES (N'admin', N'$2b$10$rtwWlMSSGaOP4VFEk10m3uGWqFCyxSMB7HKVu8vMCJ/x2GP0pQb9.', @AdminRoleId);
END
GO
