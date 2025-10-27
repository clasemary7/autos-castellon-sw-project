-- Autos Castellón — Seeds para PostgreSQL
-- Ejecutar en la base: autoscastellon
-- Requisitos: esquema ac ya creado (ver script de schema) y extensión pgcrypto/uuid activa si se usan UUID.

-- Asegurar esquema (inofensivo si ya existe)
CREATE SCHEMA IF NOT EXISTS ac;

-- Catálogos básicos (idempotentes)
INSERT INTO ac."Role"("Name") VALUES
  ('Dueño'), ('Contador'), ('Vendedor')
ON CONFLICT ("Name") DO NOTHING;

INSERT INTO ac."VehicleStatus"("Name") VALUES
  ('DISPONIBLE'), ('VENDIDO'), ('RESERVADO')
ON CONFLICT ("Name") DO NOTHING;

INSERT INTO ac."SaleType"("Name") VALUES
  ('CONTADO'), ('CRÉDITO')
ON CONFLICT ("Name") DO NOTHING;

INSERT INTO ac."PaymentMethod"("Name") VALUES
  ('EFECTIVO'), ('TRANSFERENCIA'), ('TARJETA'), ('DEPÓSITO')
ON CONFLICT ("Name") DO NOTHING;

INSERT INTO ac."ExpenseCategory"("Name") VALUES
  ('TRÁMITES'), ('MANTENIMIENTO'), ('REPARACIÓN'), ('LAVADO'), ('OTROS')
ON CONFLICT ("Name") DO NOTHING;

-- Usuario admin para login de la app
-- Credenciales: admin / AutosCastellon#2025 (bcrypt cost=10)
DO $$
DECLARE v_role_id INT;
BEGIN
  SELECT "RoleId" INTO v_role_id FROM ac."Role" WHERE "Name" = 'Dueño';
  IF v_role_id IS NULL THEN
    INSERT INTO ac."Role"("Name") VALUES ('Dueño') ON CONFLICT ("Name") DO NOTHING;
    SELECT "RoleId" INTO v_role_id FROM ac."Role" WHERE "Name" = 'Dueño';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM ac."User" WHERE "Username" = 'admin') THEN
    INSERT INTO ac."User"("Username","PasswordHash","RoleId","IsActive")
    VALUES ('admin', '$2b$10$0jBvWea.CyM97YEMKIWBjuTp4Rivi7SU8OHaTIoq030uwijjiFF6.', v_role_id, TRUE);
  ELSE
    UPDATE ac."User"
      SET "PasswordHash" = '$2b$10$0jBvWea.CyM97YEMKIWBjuTp4Rivi7SU8OHaTIoq030uwijjiFF6.',
          "RoleId" = v_role_id,
          "IsActive" = TRUE
    WHERE "Username" = 'admin';
  END IF;
END$$;

-- (Opcional) Usuarios adicionales
-- contador1 / Contador#2025!
DO $$
DECLARE r INT;
BEGIN
  SELECT "RoleId" INTO r FROM ac."Role" WHERE "Name" = 'Contador';
  IF NOT EXISTS (SELECT 1 FROM ac."User" WHERE "Username" = 'contador1') THEN
    INSERT INTO ac."User"("Username","PasswordHash","RoleId","IsActive")
    VALUES ('contador1', '$2b$10$FBJsXflnP10iEXiohkhK2O9LQZ4RJoATTAmkpTcNnfklTv3Cz1Ca6', r, TRUE);
  END IF;
END$$;

-- vendedor1 / Vendedor#2025!
DO $$
DECLARE r INT;
BEGIN
  SELECT "RoleId" INTO r FROM ac."Role" WHERE "Name" = 'Vendedor';
  IF NOT EXISTS (SELECT 1 FROM ac."User" WHERE "Username" = 'vendedor1') THEN
    INSERT INTO ac."User"("Username","PasswordHash","RoleId","IsActive")
    VALUES ('vendedor1', '$2b$10$qgxFoNL8t6YUumM9HTmdzexKKnXNDn2V.hcWBW6oaSGAinvf7hOTm', r, TRUE);
  END IF;
END$$;

-- Verificación rápida
SELECT u."Username", r."Name" AS rol, u."IsActive"
FROM ac."User" u
LEFT JOIN ac."Role" r ON r."RoleId" = u."RoleId"
WHERE u."Username" IN ('admin','contador1','vendedor1');

