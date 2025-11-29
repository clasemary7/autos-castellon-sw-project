-- Seeds de seguridad (roles y usuarios por rol)
-- Ejecutar después de provisionar el esquema (npm run db:migrate)

BEGIN;

-- Roles base
INSERT INTO ac."Role"("Name") VALUES ('Dueño'),('Contador'),('Vendedor')
ON CONFLICT ("Name") DO NOTHING;

-- Usuarios por rol (contraseña: AutosCastellon#2025)
DO $$
DECLARE
  owner_role INT;
  accountant_role INT;
  seller_role INT;
BEGIN
  SELECT "RoleId" INTO owner_role FROM ac."Role" WHERE "Name"='Dueño';
  SELECT "RoleId" INTO accountant_role FROM ac."Role" WHERE "Name"='Contador';
  SELECT "RoleId" INTO seller_role FROM ac."Role" WHERE "Name"='Vendedor';

  IF owner_role IS NULL OR accountant_role IS NULL OR seller_role IS NULL THEN
    RAISE EXCEPTION 'Roles base no existen. Ejecuta npm run db:migrate primero.';
  END IF;

  INSERT INTO ac."User"("Username","PasswordHash","RoleId","IsActive")
  SELECT 'admin', '$2b$10$2TKL8rasf0UWLBjlhbP9COb6q1fJc5lk6ji7cKlo7.TDEqAFvjUWy', owner_role, TRUE
  WHERE NOT EXISTS (SELECT 1 FROM ac."User" WHERE "Username"='admin');

  INSERT INTO ac."User"("Username","PasswordHash","RoleId","IsActive")
  SELECT 'contabilidad', '$2b$10$2TKL8rasf0UWLBjlhbP9COb6q1fJc5lk6ji7cKlo7.TDEqAFvjUWy', accountant_role, TRUE
  WHERE NOT EXISTS (SELECT 1 FROM ac."User" WHERE "Username"='contabilidad');

  INSERT INTO ac."User"("Username","PasswordHash","RoleId","IsActive")
  SELECT 'ventas', '$2b$10$2TKL8rasf0UWLBjlhbP9COb6q1fJc5lk6ji7cKlo7.TDEqAFvjUWy', seller_role, TRUE
  WHERE NOT EXISTS (SELECT 1 FROM ac."User" WHERE "Username"='ventas');
END $$;

COMMIT;
