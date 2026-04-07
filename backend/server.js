require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { requireEnv, parseAllowedOrigins, normalizeOrigin } = require('./src/utils/config');
const { dataSource } = require('./src/db/data-source');
const { validateCredentials, findUserById } = require('./src/services/auth.service');
const { authenticateJWT, requireRole } = require('./src/middleware/auth');
const vehicleRoutes = require('./src/routes/vehicle.routes');
const expenseRoutes = require('./src/routes/expense.routes');
const catalogRoutes = require('./src/routes/catalog.routes');
const userRoutes = require('./src/routes/user.routes');
const purchaseRoutes = require('./src/routes/purchase.routes');
const saleRoutes = require('./src/routes/sale.routes');
const reportRoutes = require('./src/routes/report.routes');
const dashboardRoutes = require('./src/routes/dashboard.routes');
const journalRoutes = require('./src/routes/journal.routes');
const clientRoutes = require('./src/routes/client.routes');
const auditRoutes = require('./src/routes/audit.routes');

const app = express();
const PORT = process.env.PORT || 5000; // Allow Render/host to inject port, fallback for local dev
const frontendBuildPath = path.resolve(__dirname, '..', 'frontend', 'build');
const frontendIndexPath = path.join(frontendBuildPath, 'index.html');
const hasFrontendBuild = fs.existsSync(frontendIndexPath);
const apiPrefixes = [
  '/health',
  '/login',
  '/me',
  '/vehicles',
  '/expenses',
  '/catalogs',
  '/users',
  '/purchases',
  '/sales',
  '/clients',
  '/audit-log',
  '/reports',
  '/dashboard',
  '/journal',
];

let JWT_SECRET;
try {
  JWT_SECRET = requireEnv('JWT_SECRET', 'JWT_SECRET must be defined (set it in backend/.env before starting the server).');
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const allowedOrigins = Array.from(
  new Set(
    parseAllowedOrigins(
      [
        process.env.CORS_ALLOWED_ORIGINS,
        process.env.RENDER_EXTERNAL_URL,
        'http://localhost:3000',
      ]
        .filter(Boolean)
        .join(',')
    )
  )
);
const allowAllOrigins = allowedOrigins.includes('*');
const allowedOriginSet = new Set(allowedOrigins.filter((origin) => origin !== '*'));
const corsOptions = {
  origin: allowAllOrigins
    ? true
    : (origin, callback) => {
        const normalizedOrigin = normalizeOrigin(origin);
        if (!origin || allowedOriginSet.has(normalizedOrigin)) {
          return callback(null, true);
        }
        console.warn(`Blocked CORS request from origin: ${origin}`);
        return callback(new Error('Not allowed by CORS'));
      },
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());

// Health check
app.get('/health', (_req, res) => res.json({ ok: true }));

// Login endpoint
app.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const u = typeof username === 'string' ? username.trim() : '';
    const p = typeof password === 'string' ? password : '';
    const { user, reason } = await validateCredentials(u, p);
    if (!user) {
      if (reason === 'disabled') {
        return res.status(403).json({ message: 'Usuario deshabilitado' });
      }
      return res.status(401).json({ message: 'Credenciales inv\u00e1lidas' });
    }

    const token = jwt.sign({ id: user.UserId, role: user.role?.Name }, JWT_SECRET, {
      expiresIn: '1h',
    });
    res.json({ token, role: user.role?.Name });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// User info
app.get('/me', authenticateJWT, async (req, res) => {
  try {
    const user = await findUserById(req.user.id);
    if (!user) return res.status(404).json({ message: 'No encontrado' });
    res.json({ id: user.UserId, username: user.Username, role: user.role?.Name });
  } catch (err) {
    console.error('Me error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Initialize DB and start server
dataSource
  .initialize()
  .then(() => {
    console.log('DB connected');
    app.set('ds', dataSource);
    // Protected routes
    app.use('/vehicles', authenticateJWT, vehicleRoutes);
    app.use('/expenses', authenticateJWT, expenseRoutes);
    app.use('/catalogs', authenticateJWT, catalogRoutes);
    app.use('/users', authenticateJWT, userRoutes);
    app.use('/purchases', authenticateJWT, purchaseRoutes);
    app.use('/sales', authenticateJWT, saleRoutes);
    app.use('/clients', authenticateJWT, clientRoutes);
    app.use(
      '/audit-log',
      authenticateJWT,
      requireRole('Due\u00f1o', 'Contador'),
      auditRoutes
    );
    app.use(
      '/reports',
      authenticateJWT,
      requireRole('Due\u00f1o', 'Contador'),
      reportRoutes
    );
    app.use('/dashboard', authenticateJWT, dashboardRoutes);
    app.use('/journal', authenticateJWT, journalRoutes);

    if (hasFrontendBuild) {
      app.use(express.static(frontendBuildPath));
      app.get(/.*/, (req, res, next) => {
        const isApiRoute = apiPrefixes.some(
          (prefix) => req.path === prefix || req.path.startsWith(`${prefix}/`)
        );
        if (isApiRoute) {
          return next();
        }
        return res.sendFile(frontendIndexPath);
      });
    }

    app.listen(PORT, () => {
      const publicUrl = process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`;
      console.log(`Backend running on ${publicUrl}`);
    });
  })
  .catch((err) => {
    console.error('DB connection failed:', err.message);
    process.exit(1);
  });
