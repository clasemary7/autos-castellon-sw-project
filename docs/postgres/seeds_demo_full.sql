-- Seeds demo completos: 20 vehículos + compras, ventas (contado/crédito), pagos y gastos
-- Ejecutar en la BD autoscastellon tras crear el esquema y catálogos

BEGIN;

-- 0) Asegurar catálogos mínimos (idempotente)
INSERT INTO ac."VehicleStatus"("Name") VALUES ('DISPONIBLE'),('VENDIDO'),('RESERVADO')
ON CONFLICT ("Name") DO NOTHING;
INSERT INTO ac."SaleType"("Name") VALUES ('CONTADO'),('CRÉDITO')
ON CONFLICT ("Name") DO NOTHING;
INSERT INTO ac."PaymentMethod"("Name") VALUES ('EFECTIVO'),('TRANSFERENCIA')
ON CONFLICT ("Name") DO NOTHING;
INSERT INTO ac."ExpenseCategory"("Name") VALUES ('TRÁMITES'),('MANTENIMIENTO'),('REPARACIÓN'),('LAVADO'),('OTROS')
ON CONFLICT ("Name") DO NOTHING;

-- 1) Insertar 20 vehículos demo si faltan (usa VIN únicos)
-- Reutiliza el script dedicado si ya lo ejecutaste. Este bloque es seguro e idempotente.
DO $$
DECLARE s_id SMALLINT;
BEGIN
  SELECT "StatusId" INTO s_id FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE';
  IF s_id IS NULL THEN RAISE EXCEPTION 'No existe estado DISPONIBLE'; END IF;
  PERFORM 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0001';
  IF NOT FOUND THEN
    INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","PrecioVenta","StatusId") VALUES
      (gen_random_uuid(),'VIN-DEMO-0001','M-0001','Toyota','Corolla',2018,'Blanco',180000,ROUND(180000*0.15,2),ROUND(180000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0002','M-0002','Nissan','Sentra',2019,'Gris',195000,ROUND(195000*0.15,2),ROUND(195000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0003','M-0003','Honda','Civic',2017,'Rojo',210000,ROUND(210000*0.15,2),ROUND(210000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0004','M-0004','Hyundai','Elantra',2020,'Azul',220000,ROUND(220000*0.15,2),ROUND(220000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0005','M-0005','Kia','Rio',2016,'Negro',160000,ROUND(160000*0.15,2),ROUND(160000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0006','M-0006','Mazda','3',2018,'Plata',230000,ROUND(230000*0.15,2),ROUND(230000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0007','M-0007','Ford','Fiesta',2015,'Blanco',140000,ROUND(140000*0.15,2),ROUND(140000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0008','M-0008','Chevrolet','Aveo',2014,'Gris',130000,ROUND(130000*0.15,2),ROUND(130000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0009','M-0009','Volkswagen','Jetta',2019,'Azul',245000,ROUND(245000*0.15,2),ROUND(245000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0010','M-0010','Toyota','Yaris',2017,'Rojo',170000,ROUND(170000*0.15,2),ROUND(170000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0011','M-0011','Nissan','Versa',2020,'Blanco',210000,ROUND(210000*0.15,2),ROUND(210000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0012','M-0012','Hyundai','Tucson',2018,'Gris',320000,ROUND(320000*0.15,2),ROUND(320000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0013','M-0013','Kia','Sportage',2019,'Negro',350000,ROUND(350000*0.15,2),ROUND(350000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0014','M-0014','Mazda','CX-5',2018,'Blanco',390000,ROUND(390000*0.15,2),ROUND(390000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0015','M-0015','Honda','CR-V',2017,'Gris',380000,ROUND(380000*0.15,2),ROUND(380000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0016','M-0016','Toyota','Hilux',2016,'Plata',450000,ROUND(450000*0.15,2),ROUND(450000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0017','M-0017','Ford','Ranger',2016,'Azul',430000,ROUND(430000*0.15,2),ROUND(430000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0018','M-0018','Chevrolet','Tracker',2020,'Rojo',360000,ROUND(360000*0.15,2),ROUND(360000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0019','M-0019','Hyundai','Accent',2015,'Blanco',155000,ROUND(155000*0.15,2),ROUND(155000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0020','M-0020','Volkswagen','Gol',2014,'Negro',125000,ROUND(125000*0.15,2),ROUND(125000*1.25,2),s_id);
  END IF;
END $$;

-- Asegurar que vehículos existentes VIN-DEMO tengan PrecioVenta/Impuestos calculados si faltan
UPDATE ac."Vehicle"
SET "Impuestos" = ROUND("Costo"*0.15,2)
WHERE "VIN" LIKE 'VIN-DEMO-%' AND COALESCE("Impuestos",0)=0;

UPDATE ac."Vehicle"
SET "PrecioVenta" = ROUND("Costo"*1.25,2)
WHERE "VIN" LIKE 'VIN-DEMO-%' AND ("PrecioVenta" IS NULL OR "PrecioVenta"=0);

-- 2) Compras para todos los vehículos demo (1 por vehículo, si falta)
WITH v AS (
  SELECT "VehicleId","Costo", COALESCE("FechaIngreso", CURRENT_DATE) AS fi
  FROM ac."Vehicle" WHERE "VIN" LIKE 'VIN-DEMO-%'
)
INSERT INTO ac."Purchase"("PurchaseId","VehicleId","Fecha","Proveedor","CostoTotal","Notas")
SELECT gen_random_uuid(), v."VehicleId", (v.fi - INTERVAL '10 day')::date, 'Proveedor Demo', v."Costo", 'Compra seed'
FROM v
WHERE NOT EXISTS (SELECT 1 FROM ac."Purchase" p WHERE p."VehicleId"=v."VehicleId");

-- 3) Clientes demo (5)
INSERT INTO ac."Client"("ClientId","Name","DocId","Phone","Email") VALUES
  (gen_random_uuid(),'Juan Pérez','001-010101-0001','5555-0001','juan@example.com'),
  (gen_random_uuid(),'María López','001-020202-0002','5555-0002','maria@example.com'),
  (gen_random_uuid(),'Carlos Gómez','001-030303-0003','5555-0003','carlos@example.com'),
  (gen_random_uuid(),'Ana Torres','001-040404-0004','5555-0004','ana@example.com'),
  (gen_random_uuid(),'Luis Martínez','001-050505-0005','5555-0005','luis@example.com')
ON CONFLICT DO NOTHING;

-- 4) Ventas: marcar 12 vehículos como vendidos (alternando contado/crédito)
WITH st_cont AS (SELECT "TypeId" FROM ac."SaleType" WHERE "Name"='CONTADO'),
     st_cred AS (SELECT "TypeId" FROM ac."SaleType" WHERE "Name"='CRÉDITO'),
     v AS (
       SELECT "VehicleId","Costo", row_number() OVER (ORDER BY "VIN") rn
       FROM ac."Vehicle" WHERE "VIN" LIKE 'VIN-DEMO-%'
     ),
     choose AS (
       SELECT v."VehicleId", v."Costo",
              CASE WHEN v.rn % 2 = 0 THEN (SELECT "TypeId" FROM st_cont) ELSE (SELECT "TypeId" FROM st_cred) END AS TypeId,
              (v."Costo" * 1.25)::NUMERIC(18,2) AS Precio,
              (CURRENT_DATE - (20 - v.rn) * INTERVAL '1 day') AS Fecha,
              ((v.rn - 1) % 5) AS client_idx
       FROM v WHERE v.rn <= 12
     ),
     cli AS (
       SELECT row_number() OVER () - 1 AS idx, "ClientId"
       FROM ac."Client" ORDER BY "Name"
     )
INSERT INTO ac."Sale"("SaleId","VehicleId","Fecha","Precio","TypeId","ClientId","VendedorId","Observaciones")
SELECT gen_random_uuid(), c."VehicleId", c.Fecha, c.Precio, c.TypeId, cli."ClientId", NULL, 'Venta demo'
FROM choose c
JOIN cli ON cli.idx = c.client_idx
WHERE NOT EXISTS (SELECT 1 FROM ac."Sale" s WHERE s."VehicleId"=c."VehicleId");

-- Marcar vehículos vendidos
UPDATE ac."Vehicle" v SET "StatusId" = vs."StatusId"
FROM ac."VehicleStatus" vs
WHERE vs."Name"='VENDIDO'
  AND EXISTS (SELECT 1 FROM ac."Sale" s WHERE s."VehicleId"=v."VehicleId")
  AND v."StatusId" <> vs."StatusId";

-- 5) Pagos: para ventas a crédito, 2 pagos parciales (30% y 40% del precio)
WITH st AS (SELECT "TypeId" FROM ac."SaleType" WHERE "Name"='CRÉDITO'),
     pm_bank AS (SELECT "MethodId" FROM ac."PaymentMethod" WHERE "Name"='TRANSFERENCIA'),
     pm_cash AS (SELECT "MethodId" FROM ac."PaymentMethod" WHERE "Name"='EFECTIVO')
INSERT INTO ac."Payment"("PaymentId","SaleId","Fecha","Monto","MethodId","Nota")
SELECT gen_random_uuid(), s."SaleId", (s."Fecha" + INTERVAL '3 day'), ROUND(s."Precio"*0.30,2), (SELECT "MethodId" FROM pm_cash), 'Abono 30%'
FROM ac."Sale" s WHERE s."TypeId"=(SELECT "TypeId" FROM st)
  AND NOT EXISTS (SELECT 1 FROM ac."Payment" p WHERE p."SaleId"=s."SaleId");

WITH st AS (SELECT "TypeId" FROM ac."SaleType" WHERE "Name"='CRÉDITO'),
     pm_bank AS (SELECT "MethodId" FROM ac."PaymentMethod" WHERE "Name"='TRANSFERENCIA')
INSERT INTO ac."Payment"("PaymentId","SaleId","Fecha","Monto","MethodId","Nota")
SELECT gen_random_uuid(), s."SaleId", (s."Fecha" + INTERVAL '15 day'), ROUND(s."Precio"*0.40,2), (SELECT "MethodId" FROM pm_bank), 'Abono 40%'
FROM ac."Sale" s WHERE s."TypeId"=(SELECT "TypeId" FROM st)
  AND NOT EXISTS (SELECT 1 FROM ac."Payment" p WHERE p."SaleId"=s."SaleId" AND p."Monto" >= ROUND(s."Precio"*0.40,2));

-- 6) Gastos por vehículo (1–2 por vehículo)
WITH c_tram AS (SELECT "CategoryId" FROM ac."ExpenseCategory" WHERE "Name"='TRÁMITES'),
     c_mant AS (SELECT "CategoryId" FROM ac."ExpenseCategory" WHERE "Name"='MANTENIMIENTO')
INSERT INTO ac."Expense"("ExpenseId","VehicleId","Fecha","Monto","CategoryId","Nota")
SELECT gen_random_uuid(), v."VehicleId", CURRENT_DATE - INTERVAL '5 day', 800, (SELECT "CategoryId" FROM c_tram), 'Placas / gestoría'
FROM ac."Vehicle" v WHERE v."VIN" LIKE 'VIN-DEMO-%'
  AND NOT EXISTS (SELECT 1 FROM ac."Expense" e WHERE e."VehicleId"=v."VehicleId" AND e."Monto"=800);

WITH c_mant AS (SELECT "CategoryId" FROM ac."ExpenseCategory" WHERE "Name"='MANTENIMIENTO')
INSERT INTO ac."Expense"("ExpenseId","VehicleId","Fecha","Monto","CategoryId","Nota")
SELECT gen_random_uuid(), v."VehicleId", CURRENT_DATE - INTERVAL '2 day', 1500, (SELECT "CategoryId" FROM c_mant), 'Cambio de aceite'
FROM ac."Vehicle" v WHERE v."VIN" LIKE 'VIN-DEMO-%'
  AND NOT EXISTS (SELECT 1 FROM ac."Expense" e WHERE e."VehicleId"=v."VehicleId" AND e."Monto"=1500);

-- Asientos contables demo para mostrar pasivos (compra a crédito y pago posterior)
WITH cfg AS (
  SELECT
    (SELECT "AccountId" FROM ac."Account" WHERE "Code"='1400') AS inv,
    (SELECT "AccountId" FROM ac."Account" WHERE "Code"='2000') AS ap
),
need_credit AS (
  SELECT * FROM cfg
  WHERE inv IS NOT NULL AND ap IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM ac."JournalEntry" WHERE "Concepto"='Seed compra credito demo')
),
j_credit AS (
  INSERT INTO ac."JournalEntry"("Fecha","Concepto","RefType")
  SELECT now(), 'Seed compra credito demo', 'PURCHASE'
  FROM need_credit
  RETURNING "JournalId"
)
INSERT INTO ac."JournalLine"("JournalId","AccountId","Debit","Credit","Nota")
SELECT j_credit."JournalId", need_credit.inv, 95000.00, 0, 'Inventario'
FROM j_credit CROSS JOIN need_credit
UNION ALL
SELECT j_credit."JournalId", need_credit.ap, 0, 95000.00, 'CxP Proveedores'
FROM j_credit CROSS JOIN need_credit;

WITH cfg AS (
  SELECT
    (SELECT "AccountId" FROM ac."Account" WHERE "Code"='2000') AS ap,
    (SELECT "AccountId" FROM ac."Account" WHERE "Code"='1200') AS bank
),
need_pay AS (
  SELECT * FROM cfg
  WHERE ap IS NOT NULL AND bank IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM ac."JournalEntry" WHERE "Concepto"='Seed pago proveedores demo')
),
j_pay AS (
  INSERT INTO ac."JournalEntry"("Fecha","Concepto","RefType")
  SELECT now(), 'Seed pago proveedores demo', 'PURCHASE_PAYMENT'
  FROM need_pay
  RETURNING "JournalId"
)
INSERT INTO ac."JournalLine"("JournalId","AccountId","Debit","Credit","Nota")
SELECT j_pay."JournalId", need_pay.ap, 35000.00, 0, 'Pago parcial CxP'
FROM j_pay CROSS JOIN need_pay
UNION ALL
SELECT j_pay."JournalId", need_pay.bank, 0, 35000.00, 'Salida banco'
FROM j_pay CROSS JOIN need_pay;

COMMIT;
