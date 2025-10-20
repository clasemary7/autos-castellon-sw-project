# Roadmap por Sprints (MVP ~12 semanas)

Este roadmap divide el trabajo en 6 sprints de 2 semanas (12 semanas totales). Un Sprint 7 opcional cubre preparación para producción.

## Sprint 1 — Fundamentos y Autenticación
- Objetivos
  - Configuración de entorno, estándares y base del proyecto.
  - Autenticación JWT y control de acceso por roles.
- Entregables
  - Middleware `auth` y `requireRole` implementados.
  - Endpoints: `POST /login`, `GET /me`.
  - Seed de usuarios (Dueño, Contador, Vendedor).
  - Documentación de endpoints iniciales (README y/o OpenAPI).
- Criterios de aceptación
  - Se puede iniciar sesión y obtener datos del usuario autenticado.
  - Acceso restringido por rol probado en al menos un endpoint protegido.
- Demo
  - Flujo de login desde el frontend y acceso a `/me`.
- Riesgos/Mitigación
  - Gestión de secretos: usar `.env` y variables de entorno.

## Sprint 2 — Modelo de Datos y CRUD de Inventario
- Objetivos
  - Definir modelo de datos inicial en DB y migraciones.
  - CRUD completo de vehículos con campos financieros.
- Entregables
  - Tablas/entidades: `User`, `Vehicle`, `Expense`, `AuditLog`.
  - Endpoints `/vehicles` (GET, POST, GET/:id, PUT/:id, DELETE/:id).
  - Listado y detalle en frontend con rutas protegidas.
- Criterios de aceptación
  - Crear/editar/eliminar vehículos y verlos en lista/detalle.
  - AuditLog registra operaciones básicas.
- Demo
  - Alta/edición/baja de vehículo desde UI.

## Sprint 3 — Gastos y Relación con Vehículos
- Objetivos
  - Registrar gastos generales y por vehículo.
  - Filtrar gastos por vehículo/fecha/categoría.
- Entregables
  - Endpoints `/expenses` (CRUD).
  - UI de gastos (asociación a vehículo cuando aplique).
- Criterios de aceptación
  - Crear/editar/eliminar gastos y ver totales por vehículo.
- Demo
  - Flujo completo de registro de gasto y visualización en vehículo.

## Sprint 4 — Compras, Ventas y Pagos (Crédito)
- Objetivos
  - Registrar compras y ventas (contado y crédito).
  - Pagos parciales y saldo pendiente.
- Entregables
  - Entidades: `Purchase`, `Sale`, `Payment`, `Client` (según necesidad).
  - Endpoints: `POST /purchases`, `POST /sales`, `POST /sales/:id/payments` y consultas básicas.
- Criterios de aceptación
  - Alta de venta a crédito con pagos parciales y cálculo de saldo.
- Demo
  - Simulación de venta a crédito y seguimiento de pagos.

## Sprint 5 — Documentos (PDF) y Reportes Iniciales
- Objetivos
  - Generar facturas/recibos en PDF.
  - Reportes iniciales: listado de ventas y gastos por periodo.
- Entregables
  - Servicio de PDFs (PDFKit/jsPDF) para facturas y recibos.
  - Endpoints de exportación y descarga.
- Criterios de aceptación
  - Descargar factura/recibo en PDF con datos consistentes.
- Demo
  - Generación de documentos desde UI y descarga.

## Sprint 6 — Dashboard KPIs y Reportes Financieros
- Objetivos
  - Dashboard con ventas/mes, margen, días en inventario y proyecciones.
  - Reportes: Estado de Resultados, Flujo de Caja, Rotación de Inventario.
  - Exportación a PDF/Excel.
- Entregables
  - Endpoints `/dashboard/kpis`, `/reports/*` con parámetros `from`/`to`.
  - Exportación con SheetJS (xlsx) y PDFs para reportes clave.
- Criterios de aceptación
  - KPIs calculados correctamente y reportes descargables.
- Demo
  - Recorrido por dashboard y exportaciones.

## Sprint 7 (Opcional) — Preparación para Producción
- Objetivos
  - Optimización UX, importación CSV, documentación y despliegue.
- Entregables
  - Importación CSV de inventario/ventas.
  - Manuales de instalación/operación y procedimientos de respaldo.
  - Despliegue en VPS/hosting básico y pruebas finales.
- Criterios de aceptación
  - Ambiente productivo estable con documentación completa.

---

## Dependencias y Consideraciones Transversales
- Seguridad: CORS restringido, HTTPS en prod, rotación de secretos.
- Auditoría: registro de operaciones sensibles en `AuditLog`.
- Calidad de datos: validaciones de negocio, constraints y pruebas de integridad.
- Performance: índices en campos de fecha y claves foráneas.
- Trazabilidad: versionado de esquemas (migraciones) y backups periódicos.

