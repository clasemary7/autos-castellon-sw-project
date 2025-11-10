-- Seeds demo: 20 vehículos en inventario
-- Ejecutar en la BD autoscastellon después de haber creado el esquema (docs/postgres/migrations/2025-10-29_ledger.sql)

BEGIN;

-- Obtener StatusId para DISPONIBLE
WITH s AS (
  SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE'
)
-- 1
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0001', 'M-0001', 'Toyota', 'Corolla', 2018, 'Blanco', 180000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0001');

-- 2
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0002', 'M-0002', 'Nissan', 'Sentra', 2019, 'Gris', 195000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0002');

-- 3
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0003', 'M-0003', 'Honda', 'Civic', 2017, 'Rojo', 210000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0003');

-- 4
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0004', 'M-0004', 'Hyundai', 'Elantra', 2020, 'Azul', 220000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0004');

-- 5
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0005', 'M-0005', 'Kia', 'Rio', 2016, 'Negro', 160000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0005');

-- 6
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0006', 'M-0006', 'Mazda', '3', 2018, 'Plata', 230000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0006');

-- 7
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0007', 'M-0007', 'Ford', 'Fiesta', 2015, 'Blanco', 140000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0007');

-- 8
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0008', 'M-0008', 'Chevrolet', 'Aveo', 2014, 'Gris', 130000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0008');

-- 9
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0009', 'M-0009', 'Volkswagen', 'Jetta', 2019, 'Azul', 245000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0009');

-- 10
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0010', 'M-0010', 'Toyota', 'Yaris', 2017, 'Rojo', 170000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0010');

-- 11
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0011', 'M-0011', 'Nissan', 'Versa', 2020, 'Blanco', 210000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0011');

-- 12
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0012', 'M-0012', 'Hyundai', 'Tucson', 2018, 'Gris', 320000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0012');

-- 13
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0013', 'M-0013', 'Kia', 'Sportage', 2019, 'Negro', 350000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0013');

-- 14
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0014', 'M-0014', 'Mazda', 'CX-5', 2018, 'Blanco', 390000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0014');

-- 15
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0015', 'M-0015', 'Honda', 'CR-V', 2017, 'Gris', 380000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0015');

-- 16
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0016', 'M-0016', 'Toyota', 'Hilux', 2016, 'Plata', 450000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0016');

-- 17
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0017', 'M-0017', 'Ford', 'Ranger', 2016, 'Azul', 430000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0017');

-- 18
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0018', 'M-0018', 'Chevrolet', 'Tracker', 2020, 'Rojo', 360000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0018');

-- 19
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0019', 'M-0019', 'Hyundai', 'Accent', 2015, 'Blanco', 155000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0019');

-- 20
WITH s AS (SELECT "StatusId" FROM ac."VehicleStatus" WHERE "Name"='DISPONIBLE')
INSERT INTO ac."Vehicle"("VehicleId","VIN","Placa","Marca","Modelo","Año","Color","Costo","Impuestos","StatusId")
SELECT gen_random_uuid(), 'VIN-DEMO-0020', 'M-0020', 'Volkswagen', 'Gol', 2014, 'Negro', 125000, 0, s."StatusId" FROM s
WHERE NOT EXISTS (SELECT 1 FROM ac."Vehicle" WHERE "VIN"='VIN-DEMO-0020');

COMMIT;

-- Calcular PrecioVenta e Impuestos para los VIN-DEMO si faltan
UPDATE ac."Vehicle"
SET "Impuestos" = ROUND("Costo"*0.15,2)
WHERE "VIN" LIKE 'VIN-DEMO-%' AND COALESCE("Impuestos",0)=0;

UPDATE ac."Vehicle"
SET "PrecioVenta" = ROUND("Costo"*1.25,2)
WHERE "VIN" LIKE 'VIN-DEMO-%' AND ("PrecioVenta" IS NULL OR "PrecioVenta"=0);
