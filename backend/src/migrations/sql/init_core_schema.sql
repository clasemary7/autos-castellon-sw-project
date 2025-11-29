CREATE SCHEMA IF NOT EXISTS ac;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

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
CREATE INDEX IF NOT EXISTS "IX_AuditLog_CreatedAt" ON ac."AuditLog"("CreatedAt");

CREATE TABLE IF NOT EXISTS ac."Client" (
  "ClientId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "Name" VARCHAR(150) NOT NULL,
  "DocId" VARCHAR(40),
  "Phone" VARCHAR(40),
  "Email" VARCHAR(150),
  "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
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
  CONSTRAINT "CK_Vehicle_Year" CHECK ("Año" BETWEEN 1970 AND EXTRACT(YEAR FROM CURRENT_DATE)::INT + 1),
  CONSTRAINT "CK_Vehicle_Amounts" CHECK ("Costo" >= 0 AND ("PrecioVenta" IS NULL OR "PrecioVenta" >= 0) AND "Impuestos" >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "UX_Vehicle_VIN" ON ac."Vehicle"("VIN") WHERE "VIN" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "UX_Vehicle_Placa" ON ac."Vehicle"("Placa") WHERE "Placa" IS NOT NULL;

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
CREATE INDEX IF NOT EXISTS "IX_PurchasePayment_Purchase" ON ac."PurchasePayment"("PurchaseId");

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
CREATE UNIQUE INDEX IF NOT EXISTS "UX_Sale_Vehicle" ON ac."Sale"("VehicleId");

CREATE TABLE IF NOT EXISTS ac."Payment" (
  "PaymentId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "SaleId" UUID NOT NULL REFERENCES ac."Sale"("SaleId"),
  "Fecha" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "Monto" NUMERIC(18,2) NOT NULL,
  "MethodId" SMALLINT NOT NULL REFERENCES ac."PaymentMethod"("MethodId"),
  "Nota" VARCHAR(300),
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

CREATE TABLE IF NOT EXISTS ac."FiscalPeriod" (
  "PeriodId" SERIAL PRIMARY KEY,
  "Year" INTEGER NOT NULL,
  "Month" INTEGER NOT NULL,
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

INSERT INTO ac."Account"("Code","Name","Type") VALUES
  ('1100','Efectivo','ASSET'),
  ('1200','Banco','ASSET'),
  ('1300','Cuentas por Cobrar','ASSET'),
  ('1400','Inventario Vehículos','ASSET'),
  ('2000','Cuentas por Pagar','LIABILITY'),
  ('3100','Patrimonio','EQUITY'),
  ('4100','Ingresos por Ventas','REVENUE'),
  ('5100','Costo de Ventas','COGS'),
  ('6100','Gastos de Trámites','EXPENSE'),
  ('6200','Gastos de Mantenimiento','EXPENSE'),
  ('6300','Gastos de Reparación','EXPENSE'),
  ('6400','Gastos de Lavado','EXPENSE'),
  ('6900','Otros Gastos','EXPENSE')
ON CONFLICT ("Code") DO NOTHING;

INSERT INTO ac."SystemAccount"("Key","AccountId")
SELECT mapping.key, acct."AccountId"
FROM (VALUES
  ('CASH','1100'),
  ('BANK','1200'),
  ('AR','1300'),
  ('INVENTORY','1400'),
  ('REVENUE','4100'),
  ('COGS','5100'),
  ('AP','2000')
) AS mapping(key, code)
JOIN ac."Account" acct ON acct."Code" = mapping.code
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

UPDATE ac."ExpenseCategory" ec SET "AccountId" = acct."AccountId"
FROM ac."Account" acct
WHERE ec."Name"='TRÁMITES' AND acct."Code"='6100' AND ec."AccountId" IS NULL;

UPDATE ac."ExpenseCategory" ec SET "AccountId" = acct."AccountId"
FROM ac."Account" acct
WHERE ec."Name"='MANTENIMIENTO' AND acct."Code"='6200' AND ec."AccountId" IS NULL;

UPDATE ac."ExpenseCategory" ec SET "AccountId" = acct."AccountId"
FROM ac."Account" acct
WHERE ec."Name"='REPARACIÓN' AND acct."Code"='6300' AND ec."AccountId" IS NULL;

UPDATE ac."ExpenseCategory" ec SET "AccountId" = acct."AccountId"
FROM ac."Account" acct
WHERE ec."Name"='LAVADO' AND acct."Code"='6400' AND ec."AccountId" IS NULL;

UPDATE ac."ExpenseCategory" ec SET "AccountId" = acct."AccountId"
FROM ac."Account" acct
WHERE ec."Name"='OTROS' AND acct."Code"='6900' AND ec."AccountId" IS NULL;

UPDATE ac."PaymentMethod" pm SET "AccountId" = acct."AccountId"
FROM ac."Account" acct
WHERE pm."Name"='EFECTIVO' AND acct."Code"='1100' AND pm."AccountId" IS NULL;

UPDATE ac."PaymentMethod" pm SET "AccountId" = acct."AccountId"
FROM ac."Account" acct
WHERE pm."Name" IN ('TRANSFERENCIA','TARJETA','DEPÓSITO') AND acct."Code"='1200' AND pm."AccountId" IS NULL;

INSERT INTO ac."FiscalPeriod"("Year","Month","Closed")
SELECT yr.year_val, gs.month_val, FALSE
FROM (SELECT EXTRACT(YEAR FROM now())::INT AS year_val) AS yr
CROSS JOIN generate_series(1,12) AS gs(month_val)
ON CONFLICT ("Year","Month") DO NOTHING;

DO $$
DECLARE owner_role_id INT;
BEGIN
  SELECT "RoleId" INTO owner_role_id FROM ac."Role" WHERE "Name"='Dueño';
  IF owner_role_id IS NULL THEN
    INSERT INTO ac."Role"("Name") VALUES ('Dueño') RETURNING "RoleId" INTO owner_role_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM ac."User" WHERE "Username"='admin') THEN
    INSERT INTO ac."User"("Username","PasswordHash","RoleId","IsActive")
    VALUES ('admin','$2b$10$mwOm8i2X2mTBTFb5HExa8.0utpeJsoAXgxcd6/0Ihh9/eyOQdxhH6', owner_role_id, TRUE);
  END IF;
END $$;
