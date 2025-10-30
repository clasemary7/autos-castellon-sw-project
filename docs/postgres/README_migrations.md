# Migraciones — Contabilidad (Libro Mayor)

Este repositorio añade contabilidad de doble entrada (Chart of Accounts y Journal) para mejorar reportes financieros.

## 1) Ejecutar migración de esquema

Base de datos: `autoscastellon` (PostgreSQL)

Ejecutar el archivo:

- `docs/postgres/migrations/2025-10-29_ledger.sql`

Incluye:
- Tablas: `Account`, `SystemAccount`, `JournalEntry`, `JournalLine`, `FiscalPeriod`.
- Columnas de mapeo en `ExpenseCategory` y `PaymentMethod` para asociar cuentas contables.
- Seed de plan de cuentas básico (Activos, Pasivos, Patrimonio, Ingresos, Costo, Gastos).
 - Seeds de datos de prueba: Periodos fiscales del año en curso y asientos demo (venta contado/crédito, cobro, gasto y compra).

## 2) Reiniciar backend

```bash
cd backend
npm start
```

Las nuevas entidades se cargan automáticamente (TypeORM) desde `backend/src/entities`.

## 3) Conceder permisos al usuario de la app

Si ves errores de "permiso denegado al esquema ac" o 42501, ejecuta:

- `docs/postgres/grants_autos_user.sql` (como superusuario `postgres` o propietario)

Esto otorga USAGE al esquema y CRUD sobre tablas/secuencias existentes y futuras para el rol `autos_user`.

## 4) Cargar datos demo (20 vehículos)

Ejecuta el seed de inventario:

- `docs/postgres/seeds_demo_vehicles.sql`

Inserta 20 vehículos DISPONIBLES con marcas y años variados. El script es idempotente (usa VIN únicos y `WHERE NOT EXISTS`).

## 5) Cargar datos demo completos (compras, ventas, pagos, gastos)

Para poblar todas las tablas ligadas al inventario (compras, ventas contado/crédito con abonos y gastos por vehículo):

- `docs/postgres/seeds_demo_full.sql`

Este seed es idempotente. Marca 12 vehículos como vendidos (alternando CONTADO/CRÉDITO), crea dos abonos para ventas a crédito y asigna dos gastos por vehículo.

## 3) ¿Qué cambia funcionalmente?

- Al crear una venta/compras/gasto/pago se registra un asiento contable (JournalEntry + JournalLines).
- Reportes financieros (ER y BG) pueden consultarse desde el Libro Mayor con:
  - `/reports/income-statement/gl?from=YYYY-MM-DD&to=YYYY-MM-DD`
  - `/reports/balance-sheet/gl?at=YYYY-MM-DD`

Los reportes previos (operativos) se mantienen disponibles para referencia.
