-- Autos Castellon
-- Script maestro del esquema actual del sistema
-- Fuente: backend/src/migrations + consultas reales usadas por el backend
-- Uso: copiar y pegar completo en PostgreSQL (UTF-8)

BEGIN;

CREATE SCHEMA IF NOT EXISTS ac;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- 1) TABLAS Y COLUMNAS
-- ============================================================

CREATE TABLE IF NOT EXISTS ac."Role" (
  "RoleId" SERIAL PRIMARY KEY,
  "Name" VARCHAR(50) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS ac."VehicleStatus" (
  "StatusId" SMALLSERIAL PRIMARY KEY,
  "Name" VARCHAR(25) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS ac."SaleType" (
  "TypeId" SMALLSERIAL PRIMARY KEY,
  "Name" VARCHAR(25) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS ac."Account" (
  "AccountId" SERIAL PRIMARY KEY,
  "Code" VARCHAR(20) UNIQUE NOT NULL,
  "Name" VARCHAR(120) NOT NULL,
  "Type" VARCHAR(20) NOT NULL,
  "Level" VARCHAR(20) NOT NULL DEFAULT 'DETALLE',
  "ParentId" INTEGER REFERENCES ac."Account"("AccountId"),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS ac."SystemAccount" (
  "Key" VARCHAR(40) PRIMARY KEY,
  "AccountId" INTEGER NOT NULL REFERENCES ac."Account"("AccountId")
);

CREATE TABLE IF NOT EXISTS ac."PaymentMethod" (
  "MethodId" SMALLSERIAL PRIMARY KEY,
  "Name" VARCHAR(30) UNIQUE NOT NULL,
  "AccountId" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS ac."ExpenseCategory" (
  "CategoryId" SMALLSERIAL PRIMARY KEY,
  "Name" VARCHAR(60) UNIQUE NOT NULL,
  "AccountId" INTEGER NULL
);

CREATE TABLE IF NOT EXISTS ac."User" (
  "UserId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "Username" VARCHAR(60) UNIQUE NOT NULL,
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
  "EntityId" VARCHAR(120),
  "DataBefore" JSONB,
  "DataAfter" JSONB,
  "Ip" VARCHAR(64),
  "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ac."Client" (
  "ClientId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "Name" VARCHAR(150) NOT NULL,
  "DocId" VARCHAR(40),
  "Phone" VARCHAR(40),
  "Email" VARCHAR(150),
  "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "Address" VARCHAR(200),
  "City" VARCHAR(120)
);

CREATE TABLE IF NOT EXISTS ac."Vehicle" (
  "VehicleId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "VIN" VARCHAR(50),
  "Placa" VARCHAR(20),
  "Marca" VARCHAR(60) NOT NULL,
  "Modelo" VARCHAR(60) NOT NULL,
  "Año" SMALLINT NOT NULL,
  "Color" VARCHAR(30),
  "Costo" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "PrecioVenta" NUMERIC(18,2),
  "Impuestos" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "StatusId" SMALLINT NOT NULL REFERENCES ac."VehicleStatus"("StatusId"),
  "FechaIngreso" DATE NOT NULL DEFAULT CURRENT_DATE,
  "NumeroChasis" VARCHAR(60),
  "NumeroMotor" VARCHAR(60),
  CONSTRAINT "CK_Vehicle_Year" CHECK ("Año" BETWEEN 1970 AND EXTRACT(YEAR FROM CURRENT_DATE)::INT + 1),
  CONSTRAINT "CK_Vehicle_Amounts" CHECK (
    "Costo" >= 0
    AND ("PrecioVenta" IS NULL OR "PrecioVenta" >= 0)
    AND "Impuestos" >= 0
  )
);

CREATE TABLE IF NOT EXISTS ac."Purchase" (
  "PurchaseId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "VehicleId" UUID NOT NULL REFERENCES ac."Vehicle"("VehicleId"),
  "Fecha" DATE NOT NULL DEFAULT CURRENT_DATE,
  "Proveedor" VARCHAR(150),
  "CostoTotal" NUMERIC(18,2) NOT NULL,
  "Notas" VARCHAR(500),
  "NumeroRecibo" VARCHAR(50),
  CONSTRAINT "CK_Purchase_Cost" CHECK ("CostoTotal" >= 0)
);

CREATE TABLE IF NOT EXISTS ac."PurchasePayment" (
  "PaymentId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "PurchaseId" UUID NOT NULL REFERENCES ac."Purchase"("PurchaseId"),
  "Fecha" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "Monto" NUMERIC(18,2) NOT NULL,
  "Method" VARCHAR(20) NOT NULL,
  "Nota" VARCHAR(300),
  "NumeroRecibo" VARCHAR(50) NOT NULL,
  CONSTRAINT "CK_PurchasePayment_Amount" CHECK ("Monto" > 0)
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
  CONSTRAINT "CK_Sale_Price" CHECK ("Precio" >= 0)
);

CREATE TABLE IF NOT EXISTS ac."Payment" (
  "PaymentId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "SaleId" UUID NOT NULL REFERENCES ac."Sale"("SaleId"),
  "Fecha" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "Monto" NUMERIC(18,2) NOT NULL,
  "MethodId" SMALLINT NOT NULL REFERENCES ac."PaymentMethod"("MethodId"),
  "Nota" VARCHAR(300),
  "NumeroRecibo" VARCHAR(120),
  CONSTRAINT "CK_Payment_Amount" CHECK ("Monto" > 0)
);

CREATE TABLE IF NOT EXISTS ac."Expense" (
  "ExpenseId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "VehicleId" UUID REFERENCES ac."Vehicle"("VehicleId"),
  "Fecha" DATE NOT NULL DEFAULT CURRENT_DATE,
  "Monto" NUMERIC(18,2) NOT NULL,
  "CategoryId" SMALLINT NOT NULL REFERENCES ac."ExpenseCategory"("CategoryId"),
  "Nota" VARCHAR(400),
  CONSTRAINT "CK_Expense_Amount" CHECK ("Monto" >= 0)
);

CREATE TABLE IF NOT EXISTS ac."FiscalPeriod" (
  "PeriodId" SERIAL PRIMARY KEY,
  "Year" INTEGER NOT NULL,
  "Month" INTEGER NOT NULL CHECK ("Month" BETWEEN 1 AND 12),
  "Closed" BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT "UX_FiscalPeriod" UNIQUE ("Year","Month")
);

CREATE TABLE IF NOT EXISTS ac."JournalEntry" (
  "JournalId" BIGSERIAL PRIMARY KEY,
  "Fecha" TIMESTAMPTZ NOT NULL,
  "Concepto" VARCHAR(200) NOT NULL,
  "RefType" VARCHAR(50),
  "RefId" UUID,
  "SupportDocNumber" VARCHAR(100),
  "SupportDocDescription" VARCHAR(300),
  "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ac."JournalLine" (
  "LineId" BIGSERIAL PRIMARY KEY,
  "JournalId" BIGINT NOT NULL REFERENCES ac."JournalEntry"("JournalId") ON DELETE CASCADE,
  "AccountId" INTEGER NOT NULL REFERENCES ac."Account"("AccountId"),
  "Debit" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "Credit" NUMERIC(18,2) NOT NULL DEFAULT 0,
  "VehicleId" UUID REFERENCES ac."Vehicle"("VehicleId"),
  "ClientId" UUID REFERENCES ac."Client"("ClientId"),
  "Nota" VARCHAR(400)
);

-- ============================================================
-- 2) AJUSTES DE COMPATIBILIDAD PARA BASES EXISTENTES
-- ============================================================

ALTER TABLE ac."Client" ADD COLUMN IF NOT EXISTS "Address" VARCHAR(200);
ALTER TABLE ac."Client" ADD COLUMN IF NOT EXISTS "City" VARCHAR(120);

ALTER TABLE ac."Vehicle" ADD COLUMN IF NOT EXISTS "NumeroChasis" VARCHAR(60);
ALTER TABLE ac."Vehicle" ADD COLUMN IF NOT EXISTS "NumeroMotor" VARCHAR(60);

ALTER TABLE ac."Payment" ADD COLUMN IF NOT EXISTS "NumeroRecibo" VARCHAR(120);
ALTER TABLE ac."Purchase" ADD COLUMN IF NOT EXISTS "NumeroRecibo" VARCHAR(50);
ALTER TABLE ac."JournalEntry" ADD COLUMN IF NOT EXISTS "SupportDocNumber" VARCHAR(100);
ALTER TABLE ac."JournalEntry" ADD COLUMN IF NOT EXISTS "SupportDocDescription" VARCHAR(300);
ALTER TABLE ac."Account" ADD COLUMN IF NOT EXISTS "Level" VARCHAR(20) NOT NULL DEFAULT 'DETALLE';

-- ============================================================
-- 3) INDICES
-- ============================================================

CREATE INDEX IF NOT EXISTS "IX_AuditLog_CreatedAt" ON ac."AuditLog"("CreatedAt");
CREATE UNIQUE INDEX IF NOT EXISTS "UX_Vehicle_VIN" ON ac."Vehicle"("VIN") WHERE "VIN" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "UX_Vehicle_Placa" ON ac."Vehicle"("Placa") WHERE "Placa" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "UX_Vehicle_NumeroChasis" ON ac."Vehicle"("NumeroChasis") WHERE "NumeroChasis" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "UX_Vehicle_NumeroMotor" ON ac."Vehicle"("NumeroMotor") WHERE "NumeroMotor" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "UX_Sale_Vehicle" ON ac."Sale"("VehicleId");
CREATE INDEX IF NOT EXISTS "IX_PurchasePayment_Purchase" ON ac."PurchasePayment"("PurchaseId");

-- ============================================================
-- 4) CATALOGOS Y DATOS BASE
-- ============================================================

INSERT INTO ac."Account"("Code","Name","Type","Level") VALUES
  ('1000','Efectivo','ASSET','DETALLE'),
  ('1010','Banco','ASSET','DETALLE'),
  ('1100','Cuentas por Cobrar','ASSET','DETALLE'),
  ('1400','Inventario Vehiculos','ASSET','DETALLE'),
  ('2000','Cuentas por Pagar','LIABILITY','DETALLE'),
  ('3000','Patrimonio','EQUITY','DETALLE'),
  ('4000','Ingresos por Venta','REVENUE','DETALLE'),
  ('5000','Costo de Ventas','COGS','DETALLE'),
  ('5100','Gastos Operativos','EXPENSE','DETALLE')
ON CONFLICT ("Code") DO NOTHING;

INSERT INTO ac."SystemAccount"("Key","AccountId")
SELECT mapping.key, acct."AccountId"
FROM (VALUES
  ('CASH','1000'),
  ('BANK','1010'),
  ('AR','1100'),
  ('INVENTORY','1400'),
  ('AP','2000'),
  ('REVENUE','4000'),
  ('COGS','5000'),
  ('EXPENSE','5100')
) AS mapping(key, code)
JOIN ac."Account" acct ON acct."Code" = mapping.code
ON CONFLICT ("Key") DO NOTHING;

INSERT INTO ac."Role"("Name") VALUES
  ('Dueño'),
  ('Contador'),
  ('Vendedor')
ON CONFLICT ("Name") DO NOTHING;

INSERT INTO ac."VehicleStatus"("Name") VALUES
  ('DISPONIBLE'),
  ('VENDIDO'),
  ('RESERVADO')
ON CONFLICT ("Name") DO NOTHING;

INSERT INTO ac."SaleType"("Name") VALUES
  ('CONTADO'),
  ('CRÉDITO')
ON CONFLICT ("Name") DO NOTHING;

INSERT INTO ac."PaymentMethod"("Name") VALUES
  ('EFECTIVO'),
  ('TRANSFERENCIA'),
  ('TARJETA'),
  ('DEPÓSITO')
ON CONFLICT ("Name") DO NOTHING;

INSERT INTO ac."ExpenseCategory"("Name") VALUES
  ('TRÁMITES'),
  ('MANTENIMIENTO'),
  ('REPARACIÓN'),
  ('LAVADO'),
  ('OTROS')
ON CONFLICT ("Name") DO NOTHING;

UPDATE ac."PaymentMethod" pm
SET "AccountId" = acct."AccountId"
FROM ac."Account" acct
WHERE pm."Name" = 'EFECTIVO'
  AND acct."Code" = '1000'
  AND pm."AccountId" IS NULL;

UPDATE ac."PaymentMethod" pm
SET "AccountId" = acct."AccountId"
FROM ac."Account" acct
WHERE pm."Name" IN ('TRANSFERENCIA', 'TARJETA', 'DEPÓSITO')
  AND acct."Code" = '1010'
  AND pm."AccountId" IS NULL;

UPDATE ac."ExpenseCategory" ec
SET "AccountId" = acct."AccountId"
FROM ac."Account" acct
WHERE ec."Name" IN ('TRÁMITES', 'MANTENIMIENTO', 'REPARACIÓN', 'LAVADO', 'OTROS')
  AND acct."Code" = '5100'
  AND ec."AccountId" IS NULL;

INSERT INTO ac."FiscalPeriod"("Year","Month","Closed")
SELECT yr.year_val, gs.month_val, FALSE
FROM (SELECT EXTRACT(YEAR FROM now())::INT AS year_val) AS yr
CROSS JOIN generate_series(1, 12) AS gs(month_val)
ON CONFLICT ("Year","Month") DO NOTHING;

DO $$
DECLARE
  owner_role_id INTEGER;
BEGIN
  SELECT "RoleId"
    INTO owner_role_id
  FROM ac."Role"
  WHERE "Name" = 'Dueño';

  IF owner_role_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM ac."User" WHERE "Username" = 'admin') THEN
    INSERT INTO ac."User"("Username","PasswordHash","RoleId","IsActive")
    VALUES (
      'admin',
      '$2b$10$mwOm8i2X2mTBTFb5HExa8.0utpeJsoAXgxcd6/0Ihh9/eyOQdxhH6',
      owner_role_id,
      TRUE
    );
  END IF;
END $$;

-- ============================================================
-- 5) NORMALIZACION DE CATEGORIAS DE GASTOS
--    Corrige TRAMITES/TRÁMITES y REPARACION/REPARACIÓN
-- ============================================================

DO $$
DECLARE
  key_name TEXT;
  canonical_name TEXT;
  keep_id SMALLINT;
  donor_account_id INTEGER;
BEGIN
  FOREACH key_name IN ARRAY ARRAY['TRAMITES', 'MANTENIMIENTO', 'REPARACION', 'LAVADO', 'OTROS']
  LOOP
    canonical_name := CASE key_name
      WHEN 'TRAMITES' THEN 'TRÁMITES'
      WHEN 'MANTENIMIENTO' THEN 'MANTENIMIENTO'
      WHEN 'REPARACION' THEN 'REPARACIÓN'
      WHEN 'LAVADO' THEN 'LAVADO'
      WHEN 'OTROS' THEN 'OTROS'
    END;

    SELECT "CategoryId"
      INTO keep_id
    FROM ac."ExpenseCategory"
    WHERE "Name" = canonical_name
    ORDER BY "CategoryId" ASC
    LIMIT 1;

    IF keep_id IS NULL THEN
      SELECT "CategoryId"
        INTO keep_id
      FROM ac."ExpenseCategory"
      WHERE translate(upper(trim(coalesce("Name", ''))), 'ÁÉÍÓÚÜ', 'AEIOUU') = key_name
      ORDER BY "CategoryId" ASC
      LIMIT 1;
    END IF;

    IF keep_id IS NULL THEN
      CONTINUE;
    END IF;

    UPDATE ac."ExpenseCategory"
    SET "Name" = canonical_name
    WHERE "CategoryId" = keep_id
      AND "Name" <> canonical_name;

    SELECT "AccountId"
      INTO donor_account_id
    FROM ac."ExpenseCategory"
    WHERE translate(upper(trim(coalesce("Name", ''))), 'ÁÉÍÓÚÜ', 'AEIOUU') = key_name
      AND "CategoryId" <> keep_id
      AND "AccountId" IS NOT NULL
    ORDER BY "CategoryId" ASC
    LIMIT 1;

    IF donor_account_id IS NOT NULL THEN
      UPDATE ac."ExpenseCategory"
      SET "AccountId" = donor_account_id
      WHERE "CategoryId" = keep_id
        AND "AccountId" IS NULL;
    END IF;

    UPDATE ac."Expense"
    SET "CategoryId" = keep_id
    WHERE "CategoryId" IN (
      SELECT "CategoryId"
      FROM ac."ExpenseCategory"
      WHERE translate(upper(trim(coalesce("Name", ''))), 'ÁÉÍÓÚÜ', 'AEIOUU') = key_name
        AND "CategoryId" <> keep_id
    );

    DELETE FROM ac."ExpenseCategory"
    WHERE translate(upper(trim(coalesce("Name", ''))), 'ÁÉÍÓÚÜ', 'AEIOUU') = key_name
      AND "CategoryId" <> keep_id;
  END LOOP;
END $$;

COMMIT;

-- ============================================================
-- 6) OPERACIONES SQL USADAS POR EL SISTEMA
--    Estas consultas estan comentadas para que el script principal
--    siga siendo seguro de ejecutar de una sola vez.
--    Puedes copiarlas y ejecutarlas individualmente en PostgreSQL.
-- ============================================================

-- 6.1 Catalogos
-- SELECT "CategoryId", "Name"
-- FROM ac."ExpenseCategory"
-- ORDER BY "CategoryId" ASC;

-- SELECT "MethodId", "Name"
-- FROM ac."PaymentMethod"
-- ORDER BY "MethodId" ASC;

-- SELECT "TypeId", "Name"
-- FROM ac."SaleType"
-- ORDER BY "TypeId" ASC;

-- SELECT "StatusId", "Name"
-- FROM ac."VehicleStatus"
-- ORDER BY "StatusId" ASC;

-- 6.2 Cuentas del sistema y periodo fiscal
-- SELECT "AccountId"
-- FROM ac."SystemAccount"
-- WHERE "Key" = 'CASH';

-- SELECT "Closed"
-- FROM ac."FiscalPeriod"
-- WHERE "Year" = 2026 AND "Month" = 3;

-- INSERT INTO ac."FiscalPeriod"("Year","Month","Closed")
-- VALUES (2026, 3, FALSE)
-- ON CONFLICT ("Year","Month") DO NOTHING;

-- 6.3 Inventario de vehiculos
-- SELECT v.*, vs."Name" AS "StatusName"
-- FROM ac."Vehicle" v
-- JOIN ac."VehicleStatus" vs ON vs."StatusId" = v."StatusId"
-- ORDER BY v."FechaIngreso" DESC;

-- SELECT "StatusId"
-- FROM ac."VehicleStatus"
-- WHERE "Name" = 'DISPONIBLE';

-- SELECT "StatusId"
-- FROM ac."VehicleStatus"
-- WHERE "Name" = 'VENDIDO';

-- UPDATE ac."Vehicle"
-- SET "StatusId" = (
--   SELECT "StatusId"
--   FROM ac."VehicleStatus"
--   WHERE "Name" = 'VENDIDO'
-- )
-- WHERE "VehicleId" = 'UUID_DEL_VEHICULO';

-- 6.4 Clientes
-- SELECT "ClientId", "Name", "DocId", "Phone", "Email", "Address", "City"
-- FROM ac."Client"
-- ORDER BY "Name" ASC;

-- 6.5 Compras
-- SELECT p."PurchaseId", p."Fecha", p."Proveedor", p."CostoTotal", p."NumeroRecibo",
--        v."Marca", v."Modelo", v."Placa", v."NumeroChasis", v."NumeroMotor"
-- FROM ac."Purchase" p
-- LEFT JOIN ac."Vehicle" v ON v."VehicleId" = p."VehicleId"
-- ORDER BY p."Fecha" DESC;

-- SELECT *
-- FROM ac."PurchasePayment"
-- WHERE "PurchaseId" = 'UUID_DE_COMPRA'
-- ORDER BY "Fecha" ASC;

-- 6.6 Ventas
-- SELECT s.*, c."Name" AS "ClientName"
-- FROM ac."Sale" s
-- LEFT JOIN ac."Client" c ON c."ClientId" = s."ClientId"
-- ORDER BY s."Fecha" DESC;

-- SELECT p.*, m."Name" AS "methodName"
-- FROM ac."Payment" p
-- LEFT JOIN ac."PaymentMethod" m ON m."MethodId" = p."MethodId"
-- WHERE p."SaleId" = 'UUID_DE_VENTA'
-- ORDER BY p."Fecha" ASC;

-- SELECT COALESCE(SUM("Monto"), 0) AS total_pagado
-- FROM ac."Payment"
-- WHERE "SaleId" = 'UUID_DE_VENTA';

-- 6.7 Gastos
-- SELECT e."ExpenseId", e."Fecha", e."Monto", c."Name" AS "Categoria",
--        v."Marca", v."Modelo", e."Nota"
-- FROM ac."Expense" e
-- LEFT JOIN ac."ExpenseCategory" c ON c."CategoryId" = e."CategoryId"
-- LEFT JOIN ac."Vehicle" v ON v."VehicleId" = e."VehicleId"
-- ORDER BY e."Fecha" DESC;

-- SELECT e."VehicleId",
--        COALESCE(SUM(e."Monto"), 0) AS total,
--        v."Marca",
--        v."Modelo"
-- FROM ac."Expense" e
-- LEFT JOIN ac."Vehicle" v ON v."VehicleId" = e."VehicleId"
-- GROUP BY e."VehicleId", v."Marca", v."Modelo"
-- ORDER BY total DESC;

-- 6.8 Diario y asientos contables
-- SELECT e."JournalId", e."Fecha", e."Concepto", e."SupportDocNumber", e."SupportDocDescription",
--        SUM(l."Debit") AS "TotalDebit",
--        SUM(l."Credit") AS "TotalCredit"
-- FROM ac."JournalEntry" e
-- JOIN ac."JournalLine" l ON l."JournalId" = e."JournalId"
-- GROUP BY e."JournalId", e."Fecha", e."Concepto", e."SupportDocNumber", e."SupportDocDescription"
-- ORDER BY e."Fecha" DESC, e."JournalId" DESC;

-- SELECT l."LineId", l."AccountId", a."Code", a."Name",
--        l."Debit", l."Credit", l."Nota"
-- FROM ac."JournalLine" l
-- LEFT JOIN ac."Account" a ON a."AccountId" = l."AccountId"
-- WHERE l."JournalId" = 1
-- ORDER BY l."LineId" ASC;

-- DELETE FROM ac."JournalLine"
-- WHERE "JournalId" = 1;

-- DELETE FROM ac."JournalEntry"
-- WHERE "JournalId" = 1;

-- 6.9 Estado de resultados basado en GL
-- SELECT a."Code", a."Name", a."Type",
--        SUM(COALESCE(l."Debit", 0)) AS debit,
--        SUM(COALESCE(l."Credit", 0)) AS credit
-- FROM ac."JournalLine" l
-- JOIN ac."JournalEntry" j ON j."JournalId" = l."JournalId"
-- JOIN ac."Account" a ON a."AccountId" = l."AccountId"
-- WHERE j."Fecha" >= DATE '2026-01-01'
--   AND j."Fecha" <= DATE '2026-12-31'
-- GROUP BY a."Code", a."Name", a."Type"
-- ORDER BY a."Code" ASC;

-- 6.10 Balance general basado en GL
-- SELECT a."Code", a."Name", a."Type",
--        SUM(COALESCE(l."Debit", 0)) AS debit,
--        SUM(COALESCE(l."Credit", 0)) AS credit
-- FROM ac."JournalLine" l
-- JOIN ac."JournalEntry" j ON j."JournalId" = l."JournalId"
-- JOIN ac."Account" a ON a."AccountId" = l."AccountId"
-- WHERE j."Fecha" <= DATE '2026-12-31'
-- GROUP BY a."Code", a."Name", a."Type"
-- ORDER BY a."Code" ASC;

-- 6.11 Balanza de comprobacion
-- SELECT a."Code", a."Name",
--        SUM(COALESCE(l."Debit", 0)) AS debit,
--        SUM(COALESCE(l."Credit", 0)) AS credit,
--        SUM(COALESCE(l."Debit", 0)) - SUM(COALESCE(l."Credit", 0)) AS balance
-- FROM ac."JournalLine" l
-- JOIN ac."JournalEntry" j ON j."JournalId" = l."JournalId"
-- JOIN ac."Account" a ON a."AccountId" = l."AccountId"
-- WHERE j."Fecha" <= DATE '2026-12-31'
-- GROUP BY a."Code", a."Name"
-- ORDER BY a."Code" ASC;

-- 6.12 Dashboard / KPIs desde GL
-- SELECT a."Type" AS type,
--        COALESCE(SUM(l."Debit"), 0) AS debit,
--        COALESCE(SUM(l."Credit"), 0) AS credit
-- FROM ac."JournalLine" l
-- JOIN ac."JournalEntry" j ON j."JournalId" = l."JournalId"
-- JOIN ac."Account" a ON a."AccountId" = l."AccountId"
-- WHERE j."Fecha" >= DATE '2026-01-01'
--   AND j."Fecha" <= DATE '2026-12-31'
-- GROUP BY a."Type";

-- SELECT date_trunc('month', j."Fecha")::date AS month,
--        SUM(CASE WHEN a."Type" = 'REVENUE' THEN COALESCE(l."Credit", 0) - COALESCE(l."Debit", 0) ELSE 0 END) AS revenue,
--        SUM(CASE WHEN a."Type" = 'COGS' THEN COALESCE(l."Debit", 0) - COALESCE(l."Credit", 0) ELSE 0 END) AS cogs,
--        SUM(CASE WHEN a."Type" = 'EXPENSE' THEN COALESCE(l."Debit", 0) - COALESCE(l."Credit", 0) ELSE 0 END) AS expenses
-- FROM ac."JournalLine" l
-- JOIN ac."JournalEntry" j ON j."JournalId" = l."JournalId"
-- JOIN ac."Account" a ON a."AccountId" = l."AccountId"
-- WHERE j."Fecha" >= DATE '2026-01-01'
--   AND j."Fecha" <= DATE '2026-12-31'
-- GROUP BY 1
-- ORDER BY 1;
