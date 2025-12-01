-- Seeds demo completos: 20 vehiculos + compras, ventas (contado/credito), pagos y gastos
-- Ejecutar en la BD autoscastellon tras crear el esquema y catalogos

BEGIN;

-- 0) Asegurar catalogos minimos (idempotente)
INSERT INTO ac."VehicleStatus"("Name")
SELECT v FROM (VALUES ('DISPONIBLE'),('VENDIDO'),('RESERVADO')) AS t(v)
WHERE NOT EXISTS (SELECT 1 FROM ac."VehicleStatus" vs WHERE vs."Name" = t.v);

INSERT INTO ac."SaleType"("Name")
SELECT v FROM (VALUES ('CONTADO'),('CRÉDITO')) AS t(v)
WHERE NOT EXISTS (SELECT 1 FROM ac."SaleType" st WHERE st."Name" = t.v);

INSERT INTO ac."PaymentMethod"("Name")
SELECT v FROM (VALUES ('EFECTIVO'),('TRANSFERENCIA')) AS t(v)
WHERE NOT EXISTS (SELECT 1 FROM ac."PaymentMethod" pm WHERE pm."Name" = t.v);

INSERT INTO ac."ExpenseCategory"("Name")
SELECT v FROM (VALUES ('TRAMITES'),('MANTENIMIENTO'),('REPARACION'),('LAVADO'),('OTROS')) AS t(v)
WHERE NOT EXISTS (SELECT 1 FROM ac."ExpenseCategory" ec WHERE ec."Name" = t.v);

-- 1) Insertar 20 vehiculos demo si faltan (usa VIN unicos)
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
      (gen_random_uuid(),'VIN-DEMO-0016','M-0016','Toyota','Hilux',2016,'Blanco',420000,ROUND(420000*0.15,2),ROUND(420000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0017','M-0017','Ford','Ranger',2019,'Negro',410000,ROUND(410000*0.15,2),ROUND(410000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0018','M-0018','Chevrolet','Tracker',2017,'Rojo',300000,ROUND(300000*0.15,2),ROUND(300000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0019','M-0019','Hyundai','Accent',2018,'Plata',190000,ROUND(190000*0.15,2),ROUND(190000*1.25,2),s_id),
      (gen_random_uuid(),'VIN-DEMO-0020','M-0020','Volkswagen','Gol',2016,'Azul',150000,ROUND(150000*0.15,2),ROUND(150000*1.25,2),s_id);
  END IF;
END$$;

-- 2) Clientes demo
INSERT INTO ac."Client"("ClientId","Name","DocId","Phone","Email")
SELECT * FROM (
  VALUES
    (gen_random_uuid(),'Juan Perez','001-010101-0001','5555-0001','juan@example.com'),
    (gen_random_uuid(),'Maria Lopez','001-020202-0002','5555-0002','maria@example.com'),
    (gen_random_uuid(),'Carlos Gomez','001-030303-0003','5555-0003','carlos@example.com'),
    (gen_random_uuid(),'Ana Torres','001-040404-0004','5555-0004','ana@example.com'),
    (gen_random_uuid(),'Luis Martinez','001-050505-0005','5555-0005','luis@example.com')
) AS t("ClientId","Name","DocId","Phone","Email")
WHERE NOT EXISTS (SELECT 1 FROM ac."Client" c WHERE c."DocId" = t."DocId");

-- 3) Ventas demo (contado y credito) idempotentes
WITH cli AS (
  SELECT row_number() OVER () - 1 AS idx, "ClientId"
  FROM ac."Client" ORDER BY "Name"
),
choose AS (
  SELECT v."VehicleId",
         CASE WHEN (ROW_NUMBER() OVER (ORDER BY v."VIN")) % 3 = 0 THEN 2 ELSE 1 END AS TypeId,
         (current_date - INTERVAL '1 day' * (ROW_NUMBER() OVER (ORDER BY v."VIN")*3)) AS Fecha,
         (COALESCE(v."PrecioVenta", v."Costo"*1.25)) AS Precio,
         (ROW_NUMBER() OVER (ORDER BY v."VIN")) % 5 AS client_idx
  FROM ac."Vehicle" v
)
INSERT INTO ac."Sale"("SaleId","VehicleId","Fecha","Precio","TypeId","ClientId","VendedorId","Observaciones")
SELECT gen_random_uuid(), c."VehicleId", c.Fecha, c.Precio, c.TypeId, cli."ClientId", NULL, 'Venta demo'
FROM choose c
JOIN cli ON cli.idx = c.client_idx
WHERE NOT EXISTS (SELECT 1 FROM ac."Sale" s WHERE s."VehicleId"=c."VehicleId");

-- 4) Marcar vehiculos vendidos
UPDATE ac."Vehicle" v
SET "StatusId" = vs."StatusId"
FROM ac."Sale" s
JOIN ac."VehicleStatus" vs ON vs."Name"='VENDIDO'
WHERE v."VehicleId" = s."VehicleId";

-- 5) Pagos de ventas (contado/credito)
INSERT INTO ac."Payment"("PaymentId","SaleId","Fecha","Monto","MethodId","Nota")
SELECT gen_random_uuid(), s."SaleId", s."Fecha", s."Precio", pm."MethodId", 'Pago demo'
FROM ac."Sale" s
JOIN ac."PaymentMethod" pm ON pm."Name"='EFECTIVO'
WHERE NOT EXISTS (SELECT 1 FROM ac."Payment" p WHERE p."SaleId"=s."SaleId");

-- 6) Compras demo (1 compra por vehiculo que no tenga compra)
INSERT INTO ac."Purchase"("PurchaseId","VehicleId","Fecha","Proveedor","CostoTotal","Notas","NumeroRecibo")
SELECT gen_random_uuid(), v."VehicleId", (current_date - INTERVAL '2 day' * (ROW_NUMBER() OVER (ORDER BY v."VIN")*2)),
       'Proveedor demo', v."Costo", 'Compra demo', 'REC-'||substr(v."VIN",1,8)
FROM ac."Vehicle" v
WHERE NOT EXISTS (SELECT 1 FROM ac."Purchase" p WHERE p."VehicleId"=v."VehicleId");

-- 7) Pagos de compras demo (1 pago por compra)
INSERT INTO ac."PurchasePayment"("PaymentId","PurchaseId","Fecha","Monto","Method","Nota","NumeroRecibo")
SELECT gen_random_uuid(), pc."PurchaseId", pc."Fecha", pc."CostoTotal", 'EFECTIVO', 'Pago compra demo', pc."NumeroRecibo"
FROM ac."Purchase" pc
WHERE NOT EXISTS (SELECT 1 FROM ac."PurchasePayment" pp WHERE pp."PurchaseId"=pc."PurchaseId");

-- 8) Gastos demo (relacionados a inventario cuando aplica)
INSERT INTO ac."Expense"("ExpenseId","VehicleId","Fecha","Monto","CategoryId","Nota")
SELECT gen_random_uuid(), v."VehicleId", current_date - INTERVAL '1 day' * (ROW_NUMBER() OVER (ORDER BY v."VIN")),
       1500, cat."CategoryId", 'Gasto mantenimiento demo'
FROM ac."Vehicle" v
JOIN ac."ExpenseCategory" cat ON cat."Name"='MANTENIMIENTO'
WHERE NOT EXISTS (SELECT 1 FROM ac."Expense" e WHERE e."VehicleId"=v."VehicleId");

-- Historial extendido: ventas y pagos 12 meses atras
DO $$
DECLARE
  v_rec RECORD;
  pm_id SMALLINT;
  st_id SMALLINT;
  idx INT := 0;
  s_id UUID;
BEGIN
  SELECT "MethodId" INTO pm_id FROM ac."PaymentMethod" ORDER BY "MethodId" LIMIT 1;
  SELECT "TypeId" INTO st_id FROM ac."SaleType" WHERE "Name"='CONTADO' ORDER BY "TypeId" LIMIT 1;
  FOR v_rec IN SELECT "VehicleId", COALESCE("PrecioVenta",200000) AS precio FROM ac."Vehicle" ORDER BY "VIN" LIMIT 12 LOOP
    idx := idx + 1;
    IF NOT EXISTS (SELECT 1 FROM ac."Sale" s WHERE s."VehicleId" = v_rec."VehicleId") THEN
      s_id := gen_random_uuid();
      INSERT INTO ac."Sale"("SaleId","VehicleId","Fecha","Precio","TypeId","Observaciones")
      VALUES (s_id, v_rec."VehicleId",
              (date_trunc('month', now()) - INTERVAL '1 month' * idx),
              v_rec.precio, st_id, 'Seed historico mes '||idx);
      IF pm_id IS NOT NULL THEN
        INSERT INTO ac."Payment"("PaymentId","SaleId","Fecha","Monto","MethodId","Nota")
        VALUES (gen_random_uuid(), s_id,
                (date_trunc('month', now()) - INTERVAL '1 month' * idx),
                v_rec.precio, pm_id, 'Pago seed mes '||idx);
      END IF;
    END IF;
  END LOOP;
END$$;

COMMIT;
