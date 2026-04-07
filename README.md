# Autos Castellón — Sistema Integral de Gestión Financiera y Operativa

## Introducción
Se propone el desarrollo de un Sistema Integral de Gestión Financiera y Operativa para el autolote "Autos Castellón", ubicado en Nicaragua. La solución consistirá en una plataforma web responsive que centralizará y automatizará los procesos de gestión de inventario vehicular, control de ventas, administración de caja, registro de gastos y generación de reportes financieros estratégicos.

El sistema se desarrollará bajo la metodología MVP con un plazo de ejecución de 3 meses, priorizando las funcionalidades críticas que permitan operar el negocio de inmediato y generar reportes financieros confiables. La arquitectura garantizará acceso seguro tanto local como remoto para el propietario y personal autorizado.

## Objetivo General
Desarrollar e implementar un sistema de información web robusto y escalable que automatice integralmente la generación de reportes financieros esenciales para Autos Castellón, facilitando la toma de decisiones estratégicas mediante paneles interactivos intuitivos, reportes exportables en formatos estándar y procesos operativos optimizados específicamente para el negocio de compraventa de vehículos usados.

## Objetivos Específicos
1. Definir y documentar los requisitos funcionales y no funcionales, asegurando la viabilidad técnica y operativa del MVP en el plazo establecido.
2. Implementar módulos especializados para gestión completa de inventario, registro detallado de transacciones (compras, ventas, gastos) y conciliación automatizada de movimientos financieros.
3. Desarrollar reportes automáticos para generación de Estado de Resultados, Flujo de Caja y Análisis de Rotación de Inventario, con capacidad de exportación a PDF y Excel.
4. Construir un dashboard ejecutivo con indicadores de desempeño en tiempo real.
5. Implementar sistemas de seguridad básica, control de roles, auditoría de operaciones y protocolos de respaldo automatizados.
6. Elaborar la documentación técnica y funcional completa para garantizar la mantenibilidad y escalabilidad del sistema.

## Planteamiento de la Situación Problemática
Muchos autolotes gestionan sus operaciones con hojas de cálculo o registros manuales que dificultan obtener información financiera consolidada y oportuna. Esta dependencia actual de hojas de cálculo y procesos manuales genera graves deficiencias operativas: información financiera desactualizada, dificultad para identificar vehículos de baja rentabilidad, excesos de inventario no controlados y elevado riesgo financiero por falta de conciliación oportuna. Esta situación limita significativamente la capacidad de toma de decisiones informadas y afecta directamente la rentabilidad del negocio.

## Antecedentes
- El autolote Autos Castellón se dedica a la compraventa de vehículos usados. Actualmente cuenta con un inventario aproximado de 20 vehículos.
- Ofrece opciones de financiamiento (bancos en Nicaragua y Credex), lo que implica ventas a crédito, pagos parciales y seguimiento de cuentas por cobrar.
- La operación actual basada en hojas de cálculo provoca inconsistencias en stock, dificultad de conciliación, retrasos en reportes y baja visibilidad sobre rotación y márgenes.

## Justificación
Un sistema de reportes financieros permitirá:
- Mejorar la visibilidad de la rentabilidad por vehículo y por vendedor.
- Reducir tiempos en elaboración de reportes y mejorar la frecuencia.
- Detectar inventarios y gastos que erosionan la rentabilidad.
- Apoyar decisiones estratégicas.

El retorno de inversión (ROI) proviene de la reducción de pérdidas por inventario ineficiente, mayor velocidad en cierre contable y mejores márgenes por decisiones informadas.

## Alcance del Sistema (MVP — 3 meses)
Incluye:
- Autenticación y control de acceso con tres roles: Dueño (completo), Contador (finanzas) y Vendedor (operaciones básicas).
- Módulo de inventario vehicular (CRUD) con datos financieros (costo, precio, impuestos y gastos asociados).
- Registro de operaciones: compras, ventas y gastos por vehículo.
- Generación de documentos (facturas/recibos PDF).
- Dashboard ejecutivo con KPIs clave.
- Reportes financieros (Estado de Resultados, Flujo de Caja, Rotación de Inventario) con exportación a PDF/Excel.
- Auditoría y respaldo (logs de operaciones y copias de seguridad automatizadas).

Fuera del alcance para MVP: Integraciones bancarias, financiación compleja, BI avanzado, automatizaciones de envío masivo de reportes.

## Stack Tecnológico (propuesto)
- Base de datos: PostgreSQL
- Backend: Node.js + Express (ORM recomendado: Prisma o TypeORM)
- Frontend: React (Router, Axios). Sugerido usar React 18 con CRA/Vite.
- PDFs: PDFKit (server-side) o jsPDF (client).
- Excel: SheetJS (xlsx).

## Arquitectura Actual del Repositorio
- `backend/` — Express con endpoint de login y JWT simple (usuarios en memoria).
- `frontend/` — React con formulario de login que consume `POST /login`.
- `.vscode/launch.json` — configuración para abrir `http://localhost:3000`.

## Arranque Rápido (desarrollo)
Backend:
```bash
cd autos-castellon-system/backend
npm install
npm run start  # o npm run dev (requiere nodemon)
```
Frontend:
```bash
cd autos-castellon-system/frontend
npm install
npm start
```
Notas:
- Proxy de desarrollo configurado a `http://localhost:5000` en `frontend/package.json`.
- Definir `JWT_SECRET` por variable de entorno en producción.

## Despliegue en Render
1. Sube este repositorio a GitHub.
2. En Render, crea un **Blueprint** desde el repo y usa el archivo `render.yaml`.
3. El despliegue crea una base PostgreSQL y un servicio web Node que sirve también el `frontend` compilado.
4. Si quieres datos de demostración, abre el Shell del servicio y ejecuta:
   ```bash
   npm run db:seed:all --prefix backend
   ```

Variables importantes en producción:
- `JWT_SECRET`: se genera automáticamente en Render.
- `PG_*`: quedan conectadas a la base creada por Render.
- `CORS_ALLOWED_ORIGINS`: pon la URL pública del sitio si vas a consumir la API desde otro dominio.
- `REACT_APP_IA_BASE`: opcional, solo si publicas el módulo IA aparte.

---

# Mes 1 — Esqueleto de Modelos y Endpoints

A continuación se presenta un primer esqueleto (MVP) para comenzar con autenticación/roles y CRUD de inventario.

## Modelos (borrador)
- User
  - id (uuid)
  - username (string, único)
  - passwordHash (string)
  - role (enum: DUEÑO | CONTADOR | VENDEDOR)
  - createdAt (datetime)
- Vehicle
  - id (uuid)
  - vin/placa (string)
  - marca (string)
  - modelo (string)
  - anio (int)
  - costo (decimal)
  - precioVenta (decimal)
  - impuestos (decimal)
  - estado (enum: DISPONIBLE | VENDIDO | RESERVADO)
  - fechaIngreso (date)
- Expense
  - id (uuid)
  - vehicleId (uuid, nullable para gastos generales)
  - fecha (date)
  - monto (decimal)
  - categoria (string)
  - nota (string)
- AuditLog
  - id (uuid)
  - userId (uuid)
  - action (string)
  - entity (string)
  - entityId (uuid)
  - timestamp (datetime)

## Endpoints (borrador)
- Autenticación y Usuarios
  - POST `/login` — retorna `{ token, role }`
  - GET `/me` — info del usuario actual (token)
  - GET `/users` — listado (rol: Dueño)
  - POST `/users` — crear usuario (rol: Dueño)
- Inventario (Vehicles)
  - GET `/vehicles` — listar vehículos (paginación y filtros opcionales)
  - POST `/vehicles` — crear vehículo
  - GET `/vehicles/:id` — obtener vehículo por id
  - PUT `/vehicles/:id` — actualizar vehículo
  - DELETE `/vehicles/:id` — eliminar vehículo
- Gastos (Expenses)
  - GET `/expenses` — listar gastos (por fecha/vehículo)
  - POST `/expenses` — crear gasto
  - GET `/expenses/:id`
  - PUT `/expenses/:id`
  - DELETE `/expenses/:id`

## Autorización (esbozo)
- Middleware `auth` (verifica JWT) y `requireRole(...roles)`.
- Políticas iniciales:
  - Dueño: acceso total.
  - Contador: lectura total + escritura financiera (gastos), lectura de inventario.
  - Vendedor: lectura de inventario + creación/edición limitada (sin finanzas globales).

## Estructura de Carpetas (sugerida backend)
```
backend/
  src/
    app.js
    config/
      env.js
    middleware/
      auth.js
    models/
      user.model.js
      vehicle.model.js
      expense.model.js
    routes/
      auth.routes.js
      vehicle.routes.js
      expense.routes.js
    controllers/
      auth.controller.js
      vehicle.controller.js
      expense.controller.js
    services/
      auth.service.js
      vehicle.service.js
      expense.service.js
  server.js
```

## Próximos pasos inmediatos (Mes 1)
- Incorporar ORM (Prisma/TypeORM) y migraciones.
- Implementar `/login`, `/me`, middleware JWT.
- CRUD completo de `Vehicle` y `Expense`.
- Seed inicial de usuarios (Dueño, Contador, Vendedor).
- Logs básicos en `AuditLog`.

---

## Reportes y Dashboard (avance posterior)
- Mes 2: compras/ventas/pagos y PDFs.
- Mes 3: KPIs, reportes financieros y exportaciones.

Para la planificación detallada por sprint, ver `docs/roadmap.md`.

