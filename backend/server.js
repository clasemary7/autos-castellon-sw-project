require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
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
const PORT = 5000; // Use 5000 to avoid conflict with React
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key';

app.use(cors());
app.use(express.json());

// Health check
app.get('/health', (_req, res) => res.json({ ok: true }));

// Login endpoint
app.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const u = typeof username === 'string' ? username.trim() : '';
    const p = typeof password === 'string' ? password : '';
    const user = await validateCredentials(u, p);
    if (!user) return res.status(401).json({ message: 'Credenciales inválidas' });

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
      requireRole('Dueño', 'DueAño', 'Contador'),
      auditRoutes
    );
    app.use(
      '/reports',
      authenticateJWT,
      requireRole('Dueño', 'DueAño', 'Contador'),
      reportRoutes
    );
    app.use('/dashboard', authenticateJWT, dashboardRoutes);
    app.use('/journal', authenticateJWT, journalRoutes);
    app.listen(PORT, () => {
      console.log(`Backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('DB connection failed:', err.message);
    process.exit(1);
  });
