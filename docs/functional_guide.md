# Guía Funcional y Técnica — Autos Castellón

Este documento explica las funcionalidades del sistema, cómo operan de punta a punta y dónde están implementadas en el código (backend, frontend y utilidades). Sirve como mapa para mantenimiento y evolución.

## 1) Autenticación y Roles
- Inicio de sesión (JWT) y autorización por roles.
- Flujo: el frontend envía usuario/contraseña → backend valida → responde JWT y rol → el frontend guarda token en `localStorage`.

Código relevante:
- Backend
  - `backend/src/services/auth.service.js`
  - `backend/src/middleware/auth.js`
  - `backend/src/routes/user.routes.js`
  - Entidades: `backend/src/entities/User.js`, `backend/src/entities/Role.js`
- Frontend
  - `frontend/src/components/Login.js`
  - Mecanismo de token y rol: componentes leen `localStorage` (`token`, `role`).

## 2) Inventario de Vehículos
- Alta/edición/eliminación y listado de vehículos, estados, costos e información básica.
- Estado del vehículo cambia a “VENDIDO” al registrar una venta.

Código relevante:
- Backend
  - Entidades: `backend/src/entities/Vehicle.js`, `backend/src/entities/VehicleStatus.js`
  - Servicio: `backend/src/services/vehicle.service.js`
  - Rutas: `backend/src/routes/vehicle.routes.js`
- Frontend
  - `frontend/src/components/VehiclesPage.js`

## 3) Gastos (generales y por vehículo)
- CRUD de gastos, filtros por fecha/categoría/vehículo, reportes PDF/XLSX.
- Validaciones robustas en backend (montos positivos, fechas, longitudes, UUIDs).
- La UI refresca la tabla automáticamente al crear un gasto.

Código relevante:
- Backend
  - Entidad: `backend/src/entities/Expense.js`
  - Servicio: `backend/src/services/expense.service.js`
  - Rutas: `backend/src/routes/expense.routes.js`
  - Reportes: `backend/src/routes/report.routes.js` (endpoints `/reports/expenses*`)
- Frontend
  - `frontend/src/components/ExpensesPage.js`

## 4) Ventas, Compras y Pagos (Crédito)
- Registrar ventas (contado / crédito), crear compras y aplicar pagos parciales.
- Cálculo de saldo y balance de venta.
- Factura PDF por venta.

Código relevante:
- Backend
  - Entidades: `backend/src/entities/Sale.js`, `backend/src/entities/Purchase.js`, `backend/src/entities/Payment.js`, `backend/src/entities/Client.js`
  - Servicios: `backend/src/services/sale.service.js`, `backend/src/services/purchase.service.js`
  - Rutas: `backend/src/routes/sale.routes.js`, `backend/src/routes/purchase.routes.js`
  - Factura PDF: `backend/src/services/pdf.service.js` (función `invoicePDF`), endpoints en `sale.routes.js`
- Frontend
  - `frontend/src/components/SalesPage.js`

## 5) Reportes Operativos (Ventas y Gastos)
- Listado por periodo (JSON), exportación a PDF y Excel (XLSX).
- Columnas configuradas y formato de montos/fechas unificado.

Código relevante:
- Backend
  - Rutas: `backend/src/routes/report.routes.js` (ventas: `/reports/sales`, `/reports/sales/pdf`, `/reports/sales/xlsx` — gastos: `/reports/expenses`, `/reports/expenses/pdf`, `/reports/expenses/xlsx`)
  - Utilidades PDF/XLSX: `backend/src/services/pdf.service.js`, `backend/src/services/excel.service.js`
- Frontend
  - Exportaciones y filtros en: `frontend/src/components/ExpensesPage.js`, `frontend/src/components/SalesPage.js`

## 6) Reportes Financieros (Estado de Resultados y Balance General)
- Cálculo en backend con endpoints JSON y exportación PDF/XLSX.
- Estado de Resultados: ingresos − costo de ventas − gastos.
- Balance General: efectivo, cuentas por cobrar, inventario (versión operativa).

Código relevante:
- Backend
  - Endpoints: `backend/src/routes/report.routes.js`
    - ER: `/reports/income-statement`, `/reports/income-statement/pdf`, `/reports/income-statement/xlsx`
    - BG: `/reports/balance-sheet`, `/reports/balance-sheet/pdf`, `/reports/balance-sheet/xlsx`
- Frontend
  - Página dedicada: `frontend/src/components/FinancialReportsPage.js`
  - Navegación desde menú: `frontend/src/components/Menu.js` y mapeo en `frontend/src/App.js`

## 7) Dashboard KPIs e Insights
- KPIs: ventas/mes, margen, días en inventario y totales.
- Insights (reglas simples) con recomendaciones.
- Exportación de KPIs a Excel.

Código relevante:
- Backend
  - `backend/src/routes/dashboard.routes.js`
- Frontend
  - `frontend/src/components/DashboardPage.js`

## 8) Catálogos y Auditoría
- Catálogos: categorías de gasto, tipos de venta, métodos de pago, estados de vehículo.
- Auditoría (log de operaciones) a nivel de servicio.

Código relevante:
- Backend
  - Catálogos: `backend/src/routes/catalog.routes.js`
  - Auditoría: `backend/src/services/audit.service.js`

## 9) Base de Datos y Conexión
- PostgreSQL con esquema `ac` (Roles, Usuarios, Vehículos, Ventas, Compras, Pagos, Gastos, etc.).
- Seeds para catálogos y usuario admin (`admin / AutosCastellon#2025`).
- Conexión y pool de DB via TypeORM DataSource.

Código/archivos relevantes:
- Esquema y semillas
  - `docs/postgres/seeds.sql`
- Conexión
  - `backend/src/db/data-source.js`
  - Config: `backend/.env` (credenciales y parámetros)

## 10) Exportación PDF/XLSX (Detalles)
- PDF: maquetado de tablas, truncado de notas a 120 caracteres, formateo de fechas y moneda.
- Excel: utilidades genéricas por tabla/columnas definidas.

Código relevante:
- `backend/src/services/pdf.service.js`
- `backend/src/services/excel.service.js`

## 11) UI y Navegación
- Menú principal con accesos a Inventario, Gastos, Ventas, Dashboard y Reportes Financieros.
- Páginas con filtros, formularios y tablas; exportaciones desde botones.

Código relevante:
- `frontend/src/components/Menu.js`
- `frontend/src/App.js`
- Páginas: `VehiclesPage.js`, `ExpensesPage.js`, `SalesPage.js`, `DashboardPage.js`, `FinancialReportsPage.js`

## 12) Seguridad y Autorización
- Middleware de autorización por JWT, protección por rol en endpoints sensibles.
- CORS y headers básicos configurados a nivel de servidor Express.

Código relevante:
- `backend/src/middleware/auth.js`
- `backend/server.js`

## 13) Supuestos y Limitaciones Actuales
- Reportes financieros operativos (no contabilidad completa: pasivos no modelados; patrimonio asumido).
- Inventario y costo de venta por vehículo (no promedio ponderado multi-lote).
- Reglas de negocio clave validadas en backend; faltan pruebas automatizadas extensivas.

## 14) Cómo Probar Rápido
1. Iniciar backend: `cd backend && npm start`
2. Iniciar frontend: `cd frontend && npm start`
3. Login: `admin / AutosCastellon#2025`
4. Navegar por menú y probar:
   - Inventario: alta/edición.
   - Gastos: crear y exportar PDF/XLSX.
   - Ventas: crear venta, pagos, factura PDF y exportes.
   - Dashboard: revisar KPIs e insights, exportar Excel.
   - Reportes Financieros: ER/BG JSON en pantalla y exportes PDF/XLSX.

## 15) Próximos pasos sugeridos
- Flujo de Caja formal por periodo (operativo/inversión/financiamiento).
- Cierre contable por periodo (bloqueos y auditoría visual).
- CRUD de usuarios desde UI y restablecimiento de contraseña.
- Docker Compose (frontend, backend, pg) y backups automatizados.

---

## 16) Lógica del Programa — Perspectiva del Usuario

Esta sección describe “cómo funciona” el sistema al usarlo, y la lógica de negocio aplicada tras cada acción del usuario. Para detalles técnicos de implementación consulta las rutas y servicios referenciados en las secciones anteriores.

### 16.1 Inicio de Sesión y Roles
- El usuario ingresa credenciales en la pantalla de login.
- Si son correctas, el backend emite un JWT y el rol del usuario. El frontend guarda ambos en `localStorage`.
- El menú muestra opciones según rol (Dueño/Contador/Vendedor). Las rutas del backend además validan el rol con middleware.
- Código clave: `Login.js`, `auth.service.js`, `middleware/auth.js`, `user.routes.js`.

### 16.2 Inventario
- Crear/editar un vehículo: se capturan marca, modelo, año, costo, impuestos y, opcionalmente, VIN/placa.
- Reglas de datos:
  - Año válido (entre 1970 y el año actual + 1).
  - Costo/Impuestos no negativos.
  - Unicidad parcial de VIN/placa (si se informan).
- Cambio de estado: cuando se registra una venta, el vehículo pasa a VENDIDO automáticamente.
- Listado: se muestran vehículos con columnas clave y filtros básicos.
- Código clave: `Vehicle.js`, `VehicleStatus.js`, `vehicle.service.js`, `vehicle.routes.js`, `VehiclesPage.js`.

### 16.3 Gastos
- Crear gasto: general (sin vehículo) o asociado a un vehículo, con fecha, monto, categoría y nota.
- Validaciones:
  - Monto > 0, fecha válida, nota con longitud acotada.
  - UUIDs válidos cuando aplica (vehículo).
- UI: al presionar “Guardar”, la tabla se refresca automáticamente para mostrar el nuevo gasto.
- Filtros: por fecha/categoría/vehículo; el backend aplica WHERE dinámico.
- Exportación: PDF y Excel incluyen categoría y nota; en PDF, la nota se trunca a 120 caracteres para mantener legibilidad.
- Código clave: `Expense.js`, `expense.service.js`, `expense.routes.js`, reportes en `report.routes.js` (`/reports/expenses*`), `ExpensesPage.js`, PDF/XLSX services.

### 16.4 Ventas, Compras y Pagos
- Venta: se selecciona vehículo, tipo (contado/crédito), precio y, opcionalmente, cliente y observaciones.
  - Al crear la venta, el servicio marca el vehículo como VENDIDO.
- Pagos: sobre una venta a crédito, se registran abonos con fecha y monto.
  - El saldo de la venta = Precio − suma de pagos.
  - Se previene/valida no registrar montos inválidos.
- Compra: se registra el costo total, proveedor y fecha; aporta al cálculo de “efectivo” en balance.
- Factura: se puede emitir un PDF de factura para una venta.
- Código clave: `Sale.js`, `Payment.js`, `Purchase.js`, `sale.service.js`, `purchase.service.js`, `sale.routes.js`, `SalesPage.js`, `pdf.service.js` (invoice).

### 16.5 Reportes Operativos (Ventas/Gastos)
- Filtros “desde/hasta” en UI; el backend aplica condiciones sobre los campos de fecha.
- Ventas: muestra fecha, vehículo, tipo y precio. Gastos: fecha, categoría, vehículo (si aplica), monto y nota.
- Exportaciones: PDF (tablas maquetadas) y Excel (datos en formato numérico/fecha); descargan archivos desde el navegador.
- Código clave: `report.routes.js` (/reports/sales*, /reports/expenses*), `pdf.service.js`, `excel.service.js`, `ExpensesPage.js`, `SalesPage.js`.

### 16.6 Reportes Financieros
- Estado de Resultados (por periodo):
  - Ingresos = suma de `Precio` de ventas en rango.
  - Costo de ventas (COGS) = suma de `Costo` de los vehículos vendidos en el mismo rango.
  - Gastos = suma de `Monto` de gastos en el rango.
  - Utilidad bruta = Ingresos − COGS; Utilidad neta = Utilidad bruta − Gastos.
  - Exportable a PDF/XLSX.
- Balance General (a una fecha):
  - Efectivo (aprox) = pagos cobrados hasta la fecha − (gastos + compras) hasta la fecha.
  - Cuentas por cobrar = ventas a crédito acumuladas − pagos aplicados a esas ventas.
  - Inventario = costo de vehículos sin venta registrada hasta la fecha.
  - Pasivos no modelados; Patrimonio = Activos − Pasivos.
  - Exportable a PDF/XLSX.
- Código clave: `report.routes.js` (/reports/income-statement*, /reports/balance-sheet*), `FinancialReportsPage.js`.

Notas (contabilidad GL):
- Se agregó contabilidad de doble entrada (Libro Mayor). Nuevos endpoints basados en GL:
  - `/reports/income-statement/gl` (por periodo)
  - `/reports/balance-sheet/gl` (a una fecha)
- Esquema contable y asientos: ver `docs/postgres/migrations/2025-10-29_ledger.sql` y servicios en `backend/src/services/accounting.service.js`.

### 16.7 Dashboard e Insights
- Al abrir Dashboard, el sistema calcula KPIs del periodo (ventas/mes, margen estimado, días en inventario, totales).
- Semáforos: reglas simples colorean indicadores (verde/amarillo/rojo) según umbrales predefinidos.
- Insights: recomendaciones en lenguaje natural basadas en reglas (por ejemplo, alto gasto sobre ventas, rotación lenta, margen bajo).
- Exportación de KPIs a Excel disponible.
- Código clave: `dashboard.routes.js`, `DashboardPage.js`.

### 16.8 Seguridad y Errores
- Si expira o falta el token, las llamadas protegidas devuelven 401 y la UI redirige al login.
- Validaciones del backend devuelven 400 con mensajes; la UI muestra errores y estados de carga para acciones.
- CORS/headers mínimos en servidor y protección por middleware en endpoints.

### 16.9 Exportaciones (PDF/Excel)
- Los botones de exportación disparan una solicitud autenticada que retorna un `blob`; el frontend genera una URL temporal para descargar.
- PDF usa celdas con anchos fijos y truncado de texto donde aplica.
- Excel usa una tabla genérica AOA (array-of-arrays) con columnas definidas por cada reporte.
- Código clave: `pdf.service.js`, `excel.service.js`, páginas de UI correspondientes.

### 16.10 Navegación y Refrescos
- Menú principal: Inventario, Gastos, Ventas, Dashboard y Reportes.
- Los listados de Gastos y Ventas se “re-montan” al abrir para forzar recarga; tras crear un gasto/pago, se refresca automáticamente.
- Botón “Volver” retorna al menú; “Cerrar sesión” limpia token/rol y vuelve al login.

### 16.11 Datos Iniciales (Seeds)
- Usuario administrador: `admin / AutosCastellon#2025`.
- Catálogos (roles, estados, tipos, métodos, categorías) precargados.
- Script de seeds en `docs/postgres/seeds.sql`.
