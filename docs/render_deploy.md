# Despliegue en Render

## Opción recomendada
Este repositorio quedó preparado para desplegarse en **Render** con:
- **1 servicio web Node.js** que sirve el backend y el frontend compilado.
- **1 base de datos PostgreSQL** administrada por Render.

## Pasos
1. Sube el proyecto a GitHub.
2. En Render, entra a **New +** → **Blueprint**.
3. Conecta el repositorio y confirma el archivo `render.yaml`.
4. Espera a que termine el primer deploy.
5. Abre la URL pública que Render genere para `autos-castellon-app`.

## Variables de entorno
Render configurará automáticamente:
- `JWT_SECRET`
- `PG_HOST`
- `PG_PORT`
- `PG_USER`
- `PG_PASSWORD`
- `PG_DATABASE`
- `PG_SSL=true`

Configura manualmente solo si hace falta:
- `CORS_ALLOWED_ORIGINS`: necesaria si otro dominio consumirá la API.
- `REACT_APP_IA_BASE`: opcional para el módulo de IA.

## Base de datos
Las migraciones se ejecutan antes de cada deploy con:
```bash
npm run render-migrate
```

Si quieres cargar datos demo, en el Shell del servicio ejecuta:
```bash
npm run db:seed:all --prefix backend
```

## Verificación rápida
- Salud del backend: `https://TU-APP.onrender.com/health`
- Login/API y frontend comparten el mismo dominio en producción.
