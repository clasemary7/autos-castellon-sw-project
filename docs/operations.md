# Operación y despliegue (Sprint 7)

Este documento recoge los entregables operativos del MVP: importación CSV, manuales básicos, respaldos y despliegue de referencia.

## Importación CSV (inventario)
- Script: `backend/scripts/import-vehicles-csv.js`.
- Uso: `cd backend && node scripts/import-vehicles-csv.js --file=../data/vehiculos.csv [--dry-run]`.
- Encabezados requeridos en el CSV: `VIN,Placa,Marca,Modelo,Anio,Color,Costo,PrecioVenta,Impuestos,StatusId,FechaIngreso`.
- Validación mínima: `Marca`, `Modelo` y `Anio` son obligatorios; si se omiten costos, se usan `0` y `StatusId=1`.

## Manual rápido de operación
- **Inicio**: `backend` (`npm start`) y `frontend` (`npm start`) con `.env` configurados.
- **Accesos**: roles Dueño/Contador/Vendedor (ver seeds/migraciones) para validar flujos protegidos.
- **Salud**: `GET /health` en backend; front debe cargar login y `/dashboard` solo con token válido.

## Respaldos (backups)
- Scripts: `scripts/backup-db.sh` (Linux/macOS) y `scripts/backup-db.ps1` (Windows).
- Requiere `pg_dump` en el PATH y variables `PG_HOST`, `PG_PORT`, `PG_USER`, `PG_DATABASE`, `PG_PASSWORD` definidas.
- Ejemplos:
  - Bash: `PG_PASSWORD=secret ./scripts/backup-db.sh backups/autos.dump`
  - PowerShell: `$env:PG_PASSWORD='secret'; ./scripts/backup-db.ps1 -Output backups/autos.dump`

## Despliegue de referencia (VPS/hosting simple)
- Prerrequisitos: Node 22, Postgres 14+, `pg_dump`, `git`, reverso HTTPS (Nginx/Caddy).
- Pasos mínimos:
  1) Clonar repo y copiar `.env` de backend con credenciales de DB y CORS permitidos.
  2) `cd backend && npm ci && npm run db:migrate && npm start` (o usar PM2/systemd).
  3) `cd frontend && npm ci && npm run build` y servir `build/` detrás del mismo dominio.
  4) Programar cron de respaldo: `0 2 * * * PG_PASSWORD=secret /path/scripts/backup-db.sh /var/backups/autos.dump`.
- Checklist post-despliegue: `/health` OK, login+`/me` OK, import CSV de prueba OK, backup generado en `/var/backups`.
