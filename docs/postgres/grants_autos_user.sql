-- Conceder permisos a la cuenta de aplicación (autos_user)
-- Ejecutar como superusuario (postgres) o propietario de la BD
-- Base de datos: autoscastellon

-- Si el rol no existe (opcional):
-- CREATE ROLE autos_user LOGIN PASSWORD 'Quierocambiar123';

-- Permitir conexión a la BD
GRANT CONNECT ON DATABASE autoscastellon TO autos_user;

-- Permisos sobre el esquema y objetos actuales
GRANT USAGE ON SCHEMA ac TO autos_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ac TO autos_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA ac TO autos_user;

-- Permisos para objetos futuros creados en el esquema ac
ALTER DEFAULT PRIVILEGES IN SCHEMA ac GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO autos_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA ac GRANT USAGE, SELECT ON SEQUENCES TO autos_user;

-- (Opcional) si necesitas que la app cree objetos (migraciones):
-- GRANT CREATE ON SCHEMA ac TO autos_user;

-- (Opcional) transferir propiedad del esquema a autos_user (no necesario normalmente):
-- ALTER SCHEMA ac OWNER TO autos_user;

