-- Autos Castellón — Setup desde cero (Esquema, Contabilidad y Seeds)
-- Base de datos objetivo: autoscastellon (PostgreSQL)
-- Copia y pega completo en un editor SQL (UTF-8) y ejecuta.

BEGIN;

-- 0) Esquema
CREATE SCHEMA IF NOT EXISTS ac;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1) Tablas base (Catálogos y entidades)
CREATE TABLE IF NOT EXISTS ac."Role" (
  "RoleId" SERIAL PRIMARY KEY,
  "Name" VARCHAR(50) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS ac."VehicleStatus" (
  "StatusId" SMALLSERIAL PRIMARY KEY,
  "Name" VARCHAR(20) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS ac."SaleType" (
  "TypeId" SMALLSERIAL PRIMARY KEY,
  "Name" VARCHAR(20) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS ac."PaymentMethod" (
  "MethodId" SMALLSERIAL PRIMARY KEY,
  "Name" VARCHAR(20) UNIQUE NOT NULL,
  "AccountId" INTEGER NULL -- mapeo contable (se llena más abajo)
);

CREATE TABLE IF NOT EXISTS ac."ExpenseCategory" (
  "CategoryId" SMALLSERIAL PRIMARY KEY,
  "Name" VARCHAR(50) UNIQUE NOT NULL,
  "AccountId" INTEGER NULL -- mapeo contable (se llena más abajo)
);

CREATE TABLE IF NOT EXISTS ac."User" (
  "UserId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "Username" VARCHAR(50) UNIQUE NOT NULL,
  "PasswordHash" VARCHAR(200) NOT NULL,
  "RoleId" INTEGER NOT NULL REFERENCES ac."Role"("RoleId"),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ac."AuditLog" (
  "AuditLogId" BIGSERIAL PRIMARY KEY,
  "UserId" UUID NULL REFERENCES ac."User"("UserId"),
  "Action" VARCHAR(50) NOT NULL,
  "Entity" VARCHAR(50) NOT NULL,
  "EntityId" VARCHAR(100),
  "DataBefore" JSONB,
  "DataAfter" JSONB,
  "Ip" VARCHAR(64),
  "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "IX_AuditLog_CreatedAt" ON ac."AuditLog"("CreatedAt");


CREATE TABLE IF NOT EXISTS ac."Client" (
  "ClientId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "Name" VARCHAR(120) NOT NULL,
  "DocId" VARCHAR(40),
  "Phone" VARCHAR(30),
  "Email" VARCHAR(120),
  "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ac."Vehicle" (
  "VehicleId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "VIN" VARCHAR(50),
  "Placa" VARCHAR(20),
  "Marca" VARCHAR(50) NOT NULL,
  "Modelo" VARCHAR(50) NOT NULL,
  "Año" SMALLINT NOT NULL,
  "Color" VARCHAR(30),
  "Costo" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "PrecioVenta" NUMERIC(18,2),
  "Impuestos" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "StatusId" SMALLINT NOT NULL REFERENCES ac."VehicleStatus"("StatusId"),
  "FechaIngreso" DATE NOT NULL DEFAULT CURRENT_DATE,
  CONSTRAINT "CK_Vehicle_Año" CHECK ("Año" BETWEEN 1970 AND EXTRACT(YEAR FROM CURRENT_DATE)::INT + 1),
  CONSTRAINT "CK_Vehicle_Costos" CHECK ("Costo" >= 0 AND ("PrecioVenta" IS NULL OR "PrecioVenta" >= 0) AND "Impuestos" >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "UX_Vehicle_VIN" ON ac."Vehicle"("VIN") WHERE "VIN" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "UX_Vehicle_Placa" ON ac."Vehicle"("Placa") WHERE "Placa" IS NOT NULL;

CREATE TABLE IF NOT EXISTS ac."Purchase" (
  "PurchaseId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "VehicleId" UUID NOT NULL REFERENCES ac."Vehicle"("VehicleId"),
  "Fecha" DATE NOT NULL DEFAULT CURRENT_DATE,
  "Proveedor" VARCHAR(120),
  "CostoTotal" NUMERIC(18,2) NOT NULL,
  "Notas" VARCHAR(500),
  CONSTRAINT "CK_Purchase_Costo" CHECK ("CostoTotal" >= 0)
);

CREATE TABLE IF NOT EXISTS ac."Sale" (
  "SaleId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "VehicleId" UUID NOT NULL REFERENCES ac."Vehicle"("VehicleId"),
  "Fecha" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "Precio" NUMERIC(18,2) NOT NULL,
  "TypeId" SMALLINT NOT NULL REFERENCES ac."SaleType"("TypeId"),
  "ClientId" UUID REFERENCES ac."Client"("ClientId"),
  "VendedorId" UUID REFERENCES ac."User"("UserId"),
  "Observaciones" VARCHAR(500),
  CONSTRAINT "CK_Sale_Precio" CHECK ("Precio" >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "UX_Sale_Vehicle" ON ac."Sale"("VehicleId");

CREATE TABLE IF NOT EXISTS ac."Payment" (
  "PaymentId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "SaleId" UUID NOT NULL REFERENCES ac."Sale"("SaleId"),
  "Fecha" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "Monto" NUMERIC(18,2) NOT NULL,
  "MethodId" SMALLINT NOT NULL REFERENCES ac."PaymentMethod"("MethodId"),
  "Nota" VARCHAR(300),
  CONSTRAINT "CK_Payment_Monto" CHECK ("Monto" > 0)
);

CREATE TABLE IF NOT EXISTS ac."Expense" (
  "ExpenseId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "VehicleId" UUID REFERENCES ac."Vehicle"("VehicleId"),
  "Fecha" DATE NOT NULL DEFAULT CURRENT_DATE,
  "Monto" NUMERIC(18,2) NOT NULL,
  "CategoryId" SMALLINT NOT NULL REFERENCES ac."ExpenseCategory"("CategoryId"),
  "Nota" VARCHAR(300),
  CONSTRAINT "CK_Expense_Monto" CHECK ("Monto" > 0)
);
CREATE INDEX IF NOT EXISTS "IX_Purchase_VehicleId" ON ac."Purchase"("VehicleId","Fecha");
CREATE INDEX IF NOT EXISTS "IX_Sale_Fecha" ON ac."Sale"("Fecha");
CREATE INDEX IF NOT EXISTS "IX_Payment_SaleId" ON ac."Payment"("SaleId","Fecha");
CREATE INDEX IF NOT EXISTS "IX_Expense_VehicleId" ON ac."Expense"("VehicleId","Fecha");

-- 2) Contabilidad (Libro mayor)
CREATE TABLE IF NOT EXISTS ac."Account" (
  "AccountId" SERIAL PRIMARY KEY,
  "Code" VARCHAR(20) UNIQUE NOT NULL,
  "Name" VARCHAR(100) NOT NULL,
  "Type" VARCHAR(20) NOT NULL, -- ASSET | LIABILITY | EQUITY | REVENUE | COGS | EXPENSE
  "ParentId" INTEGER REFERENCES ac."Account"("AccountId"),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS ac."SystemAccount" (
  "Key" VARCHAR(40) PRIMARY KEY, -- e.g., CASH, BANK, AR, INVENTORY, REVENUE, COGS
  "AccountId" INTEGER NOT NULL REFERENCES ac."Account"("AccountId")
);

CREATE TABLE IF NOT EXISTS ac."JournalEntry" (
  "JournalId" BIGSERIAL PRIMARY KEY,
  "Fecha" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "Concepto" VARCHAR(200) NOT NULL,
  "RefType" VARCHAR(40), -- SALE | PAYMENT | PURCHASE | EXPENSE
  "RefId" UUID,
  "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ac."JournalLine" (
  "LineId" BIGSERIAL PRIMARY KEY,
  "JournalId" BIGINT NOT NULL REFERENCES ac."JournalEntry"("JournalId") ON DELETE CASCADE,
  "AccountId" INTEGER NOT NULL REFERENCES ac."Account"("AccountId"),
  "Debit" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "Credit" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "VehicleId" UUID,
  "ClientId" UUID,
  "Nota" VARCHAR(300)
);

CREATE TABLE IF NOT EXISTS ac."FiscalPeriod" (
  "PeriodId" SERIAL PRIMARY KEY,
  "Year" INT NOT NULL,
  "Month" INT NOT NULL CHECK ("Month" BETWEEN 1 AND 12),
  "Closed" BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE ("Year","Month")
);

-- 3) Seeds: plan de cuentas y catálogos app
INSERT INTO ac."Account"("Code","Name","Type") VALUES
  ('1100','Efectivo', 'ASSET'),
  ('1200','Banco', 'ASSET'),
  ('1300','Cuentas por Cobrar', 'ASSET'),
  ('1400','Inventario Vehículos', 'ASSET'),
  ('2000','Cuentas por Pagar', 'LIABILITY'),
  ('3100','Patrimonio', 'EQUITY'),
  ('4100','Ingresos por Ventas', 'REVENUE'),
  ('5100','Costo de Ventas', 'COGS'),
  ('6100','Gastos de Trámites', 'EXPENSE'),
  ('6200','Gastos de Mantenimiento', 'EXPENSE'),
  ('6300','Gastos de Reparación', 'EXPENSE'),
  ('6400','Gastos de Lavado', 'EXPENSE'),
  ('6900','Otros Gastos', 'EXPENSE')
ON CONFLICT ("Code") DO NOTHING;

INSERT INTO ac."SystemAccount"("Key","AccountId")
SELECT k, a."AccountId" FROM (
  VALUES ('CASH','1100'),
         ('BANK','1200'),
         ('AR','1300'),
         ('INVENTORY','1400'),
         ('REVENUE','4100'),
         ('COGS','5100'),
         ('AP','2000')
) m(k,code)
JOIN ac."Account" a ON a."Code"=m.code
ON CONFLICT ("Key") DO NOTHING;

INSERT INTO ac."Role"("Name") VALUES ('Dueño'),('Contador'),('Vendedor')
ON CONFLICT ("Name") DO NOTHING;

INSERT INTO ac."VehicleStatus"("Name") VALUES ('DISPONIBLE'),('VENDIDO'),('RESERVADO')
ON CONFLICT ("Name") DO NOTHING;

INSERT INTO ac."SaleType"("Name") VALUES ('CONTADO'),('CRÉDITO')
ON CONFLICT ("Name") DO NOTHING;

INSERT INTO ac."PaymentMethod"("Name") VALUES ('EFECTIVO'),('TRANSFERENCIA'),('TARJETA'),('DEPÓSITO')
ON CONFLICT ("Name") DO NOTHING;

INSERT INTO ac."ExpenseCategory"("Name") VALUES ('TRÁMITES'),('MANTENIMIENTO'),('REPARACIÓN'),('LAVADO'),('OTROS')
ON CONFLICT ("Name") DO NOTHING;

-- Vincular categorías y métodos a cuentas por defecto
UPDATE ac."ExpenseCategory" ec SET "AccountId" = a."AccountId"
FROM ac."Account" a
WHERE ec."Name"='TRÁMITES' AND a."Code"='6100' AND ec."AccountId" IS NULL;

UPDATE ac."ExpenseCategory" ec SET "AccountId" = a."AccountId"
FROM ac."Account" a
WHERE ec."Name"='MANTENIMIENTO' AND a."Code"='6200' AND ec."AccountId" IS NULL;

UPDATE ac."ExpenseCategory" ec SET "AccountId" = a."AccountId"
FROM ac."Account" a
WHERE ec."Name"='REPARACIÓN' AND a."Code"='6300' AND ec."AccountId" IS NULL;

UPDATE ac."ExpenseCategory" ec SET "AccountId" = a."AccountId"
FROM ac."Account" a
WHERE ec."Name"='LAVADO' AND a."Code"='6400' AND ec."AccountId" IS NULL;

UPDATE ac."ExpenseCategory" ec SET "AccountId" = a."AccountId"
FROM ac."Account" a
WHERE ec."Name"='OTROS' AND a."Code"='6900' AND ec."AccountId" IS NULL;

-- Por defecto: EFECTIVO -> Caja, resto -> Banco
UPDATE ac."PaymentMethod" pm SET "AccountId" = a."AccountId"
FROM ac."Account" a
WHERE pm."Name"='EFECTIVO' AND a."Code"='1100' AND pm."AccountId" IS NULL;

UPDATE ac."PaymentMethod" pm SET "AccountId" = a."AccountId"
FROM ac."Account" a
WHERE pm."Name" IN ('TRANSFERENCIA','TARJETA','DEPÓSITO') AND a."Code"='1200' AND pm."AccountId" IS NULL;

-- Usuario admin (admin / AutosCastellon#2025)
DO $$
DECLARE v_role_id INT;
BEGIN
  SELECT "RoleId" INTO v_role_id FROM ac."Role" WHERE "Name"='Dueño';
  IF v_role_id IS NULL THEN
    INSERT INTO ac."Role"("Name") VALUES ('Dueño') ON CONFLICT ("Name") DO NOTHING;
    SELECT "RoleId" INTO v_role_id FROM ac."Role" WHERE "Name"='Dueño';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM ac."User" WHERE "Username"='admin') THEN
    INSERT INTO ac."User"("Username","PasswordHash","RoleId","IsActive")
    VALUES ('admin', '$2b$10$0jBvWea.CyM97YEMKIWBjuTp4Rivi7SU8OHaTIoq030uwijjiFF6.', v_role_id, TRUE);
  END IF;
END $$;

-- 4) Datos demo (vehículos, compras, ventas, pagos, gastos)
-- Vehículos
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), '1HGBH41JXMN109186', 'M123456', 'Toyota', 'Corolla', 2018, 'Blanco', 180000, 0, vs."StatusId"
FROM ac."VehicleStatus" vs WHERE vs."Name"='DISPONIBLE'
ON CONFLICT DO NOTHING;

INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), '1N4AL3AP4JC123456', 'M654321', 'Nissan', 'Sentra', 2019, 'Gris', 200000, 0, vs."StatusId"
FROM ac."VehicleStatus" vs WHERE vs."Name"='DISPONIBLE'
ON CONFLICT DO NOTHING;

-- Compra para primer vehículo (si existe)
DO $$
DECLARE v1 UUID;
BEGIN
  SELECT "VehicleId" INTO v1 FROM ac."Vehicle" ORDER BY "FechaIngreso" ASC LIMIT 1;
  IF v1 IS NOT NULL THEN
    INSERT INTO ac."Purchase"("PurchaseId","VehicleId","Fecha","Proveedor","CostoTotal","Notas")
    VALUES (gen_random_uuid(), v1, CURRENT_DATE - INTERVAL '15 day', 'Proveedor Demo', 180000, 'Compra inicial')
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- Venta contado para segundo vehículo (si existe)
DO $$
DECLARE v2 UUID; t SMALLINT;
BEGIN
  SELECT "VehicleId" INTO v2 FROM ac."Vehicle" ORDER BY "FechaIngreso" DESC LIMIT 1;
  SELECT "TypeId" INTO t FROM ac."SaleType" WHERE "Name"='CONTADO';
  IF v2 IS NOT NULL AND t IS NOT NULL THEN
    INSERT INTO ac."Sale"("SaleId","VehicleId","Fecha","Precio","TypeId","ClientId","VendedorId","Observaciones")
    VALUES (gen_random_uuid(), v2, now() - INTERVAL '7 day', 250000, t, NULL, NULL, 'Venta demo contado')
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- Gasto general
INSERT INTO ac."Expense"("ExpenseId","VehicleId","Fecha","Monto","CategoryId","Nota")
SELECT gen_random_uuid(), NULL, CURRENT_DATE - INTERVAL '3 day', 1500, (SELECT "CategoryId" FROM ac."ExpenseCategory" WHERE "Name"='MANTENIMIENTO'), 'Cambio de aceite'
WHERE NOT EXISTS (SELECT 1 FROM ac."Expense" LIMIT 1);

-- 5) Periodos fiscales demo
INSERT INTO ac."FiscalPeriod"("Year","Month","Closed")
SELECT EXTRACT(YEAR FROM now())::INT, m, FALSE
FROM generate_series(1,12) AS g(m)
ON CONFLICT ("Year","Month") DO NOTHING;

-- 6) Asientos contables demo (GL)
-- Venta contado 250,000 (ingreso) y COGS 200,000
WITH j AS (
  INSERT INTO ac."JournalEntry"("Fecha","Concepto","RefType")
  VALUES (now(), 'Venta demo contado', 'SALE') RETURNING "JournalId"
)
INSERT INTO ac."JournalLine"("JournalId","AccountId","Debit","Credit","Nota")
SELECT (SELECT "JournalId" FROM j), a."AccountId",
       CASE WHEN a."Code"='1100' THEN 250000.00 ELSE 0 END,
       CASE WHEN a."Code"='4100' THEN 250000.00 ELSE 0 END,
       'Seed venta'
FROM ac."Account" a WHERE a."Code" IN ('1100','4100');

WITH j AS (
  INSERT INTO ac."JournalEntry"("Fecha","Concepto","RefType")
  VALUES (now(), 'Costo de venta demo', 'SALE') RETURNING "JournalId"
)
INSERT INTO ac."JournalLine"("JournalId","AccountId","Debit","Credit","Nota")
SELECT (SELECT "JournalId" FROM j), a."AccountId",
       CASE WHEN a."Code"='5100' THEN 200000.00 ELSE 0 END,
       CASE WHEN a."Code"='1400' THEN 200000.00 ELSE 0 END,
       'Seed COGS'
FROM ac."Account" a WHERE a."Code" IN ('5100','1400');

-- Venta crédito 100,000 y cobro 30,000
WITH j AS (
  INSERT INTO ac."JournalEntry"("Fecha","Concepto","RefType")
  VALUES (now(), 'Venta demo credito', 'SALE') RETURNING "JournalId"
)
INSERT INTO ac."JournalLine"("JournalId","AccountId","Debit","Credit","Nota")
SELECT (SELECT "JournalId" FROM j), a."AccountId",
       CASE WHEN a."Code"='1300' THEN 100000.00 ELSE 0 END,
       CASE WHEN a."Code"='4100' THEN 100000.00 ELSE 0 END,
       'Seed venta credito'
FROM ac."Account" a WHERE a."Code" IN ('1300','4100');

WITH j AS (
  INSERT INTO ac."JournalEntry"("Fecha","Concepto","RefType")
  VALUES (now(), 'Cobro demo venta credito', 'PAYMENT') RETURNING "JournalId"
)
INSERT INTO ac."JournalLine"("JournalId","AccountId","Debit","Credit","Nota")
SELECT (SELECT "JournalId" FROM j), a."AccountId",
       CASE WHEN a."Code"='1200' THEN 30000.00 ELSE 0 END,
       CASE WHEN a."Code"='1300' THEN 30000.00 ELSE 0 END,
       'Seed cobro'
FROM ac."Account" a WHERE a."Code" IN ('1200','1300');

-- Gasto mantenimiento 1,500
WITH j AS (
  INSERT INTO ac."JournalEntry"("Fecha","Concepto","RefType")
  VALUES (now(), 'Gasto demo mantenimiento', 'EXPENSE') RETURNING "JournalId"
)
INSERT INTO ac."JournalLine"("JournalId","AccountId","Debit","Credit","Nota")
SELECT (SELECT "JournalId" FROM j), a."AccountId",
       CASE WHEN a."Code"='6200' THEN 1500.00 ELSE 0 END,
       CASE WHEN a."Code"='1100' THEN 1500.00 ELSE 0 END,
       'Seed gasto'
FROM ac."Account" a WHERE a."Code" IN ('6200','1100');

-- Compra vehículo 180,000 (inv contra caja)
WITH j AS (
  INSERT INTO ac."JournalEntry"("Fecha","Concepto","RefType")
  VALUES (now(), 'Compra demo vehiculo', 'PURCHASE') RETURNING "JournalId"
)
INSERT INTO ac."JournalLine"("JournalId","AccountId","Debit","Credit","Nota")
SELECT (SELECT "JournalId" FROM j), a."AccountId",
       CASE WHEN a."Code"='1400' THEN 180000.00 ELSE 0 END,
       CASE WHEN a."Code"='1100' THEN 180000.00 ELSE 0 END,
       'Seed compra'
FROM ac."Account" a WHERE a."Code" IN ('1400','1100');

-- Compra a crédito 95,000 (inv contra cuentas por pagar)
WITH j AS (
  INSERT INTO ac."JournalEntry"("Fecha","Concepto","RefType")
  VALUES (now(), 'Compra demo credito proveedores', 'PURCHASE') RETURNING "JournalId"
)
INSERT INTO ac."JournalLine"("JournalId","AccountId","Debit","Credit","Nota")
SELECT (SELECT "JournalId" FROM j), a."AccountId",
       CASE WHEN a."Code"='1400' THEN 95000.00 ELSE 0 END,
       CASE WHEN a."Code"='2000' THEN 95000.00 ELSE 0 END,
       'Seed compra credito'
FROM ac."Account" a WHERE a."Code" IN ('1400','2000');

-- Pago parcial a proveedores 35,000 (reduce pasivo con banco)
WITH j AS (
  INSERT INTO ac."JournalEntry"("Fecha","Concepto","RefType")
  VALUES (now(), 'Pago parcial proveedores demo', 'PURCHASE_PAYMENT') RETURNING "JournalId"
)
INSERT INTO ac."JournalLine"("JournalId","AccountId","Debit","Credit","Nota")
SELECT (SELECT "JournalId" FROM j), a."AccountId",
       CASE WHEN a."Code"='2000' THEN 35000.00 ELSE 0 END,
       CASE WHEN a."Code"='1200' THEN 35000.00 ELSE 0 END,
       'Seed pago proveedores'
FROM ac."Account" a WHERE a."Code" IN ('2000','1200');



COMMIT;
