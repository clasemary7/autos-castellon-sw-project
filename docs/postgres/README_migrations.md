# Migraciones

## 0) Usuarios de seguridad\n\nEjecuta \docs/postgres/seeds_security.sql\ después de \
pm run db:migrate\ para garantizar que existan los tres roles base y usuarios mínimos:\n\n| Usuario | Rol | Contraseña |\n| --- | --- | --- |\n| admin | Dueño | AutosCastellon#2025 |\n| contabilidad | Contador | AutosCastellon#2025 |\n| ventas | Vendedor | AutosCastellon#2025 |\n\nLos inserts son idempotentes, por lo que puedes reejecutar el script cuando quieras forzar la existencia de las cuentas.\n\n â€” Contabilidad (Libro Mayor)

Este repositorio aÃ±ade contabilidad de doble entrada (Chart of Accounts y Journal) para mejorar reportes financieros.

## 1) Ejecutar migraciÃ³n de esquema

Base de datos: `autoscastellon` (PostgreSQL)

Ejecutar el archivo:

- `docs/postgres/migrations/2025-10-29_ledger.sql`

Incluye:
- Tablas: `Account`, `SystemAccount`, `JournalEntry`, `JournalLine`, `FiscalPeriod`.
- Columnas de mapeo en `ExpenseCategory` y `PaymentMethod` para asociar cuentas contables.
- Seed de plan de cuentas bÃ¡sico (Activos, Pasivos, Patrimonio, Ingresos, Costo, Gastos).
 - Seeds de datos de prueba: Periodos fiscales del aÃ±o en curso y asientos demo (venta contado/crÃ©dito, cobro, gasto y compra).

## 2) Reiniciar backend

```bash
cd backend
npm start
```

Las nuevas entidades se cargan automÃ¡ticamente (TypeORM) desde `backend/src/entities`.

## 3) Conceder permisos al usuario de la app

Si ves errores de "permiso denegado al esquema ac" o 42501, ejecuta:

- `docs/postgres/grants_autos_user.sql` (como superusuario `postgres` o propietario)

Esto otorga USAGE al esquema y CRUD sobre tablas/secuencias existentes y futuras para el rol `autos_user`.

## 4) Cargar datos demo (20 vehÃ­culos)

Ejecuta el seed de inventario:

- `docs/postgres/seeds_demo_vehicles.sql`

Inserta 20 vehÃ­culos DISPONIBLES con marcas y aÃ±os variados. El script es idempotente (usa VIN Ãºnicos y `WHERE NOT EXISTS`).

## 5) Cargar datos demo completos (compras, ventas, pagos, gastos)

Para poblar todas las tablas ligadas al inventario (compras, ventas contado/crÃ©dito con abonos y gastos por vehÃ­culo):

- `docs/postgres/seeds_demo_full.sql`

Este seed es idempotente. Marca 12 vehÃ­culos como vendidos (alternando CONTADO/CRÃ‰DITO), crea dos abonos para ventas a crÃ©dito y asigna dos gastos por vehÃ­culo.

## 3) Â¿QuÃ© cambia funcionalmente?

- Al crear una venta/compras/gasto/pago se registra un asiento contable (JournalEntry + JournalLines).
- Reportes financieros (ER y BG) pueden consultarse desde el Libro Mayor con:
  - `/reports/income-statement/gl?from=YYYY-MM-DD&to=YYYY-MM-DD`
  - `/reports/balance-sheet/gl?at=YYYY-MM-DD`

Los reportes previos (operativos) se mantienen disponibles para referencia.

