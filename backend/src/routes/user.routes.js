const express = require('express');
const { createUser, listUsers } = require('../services/user.service');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

// List users (owner only)
router.get('/', requireRole('Dueño'), async (_req, res) => {
  try {
    const items = await listUsers();
    res.json(items);
  } catch (err) {
    console.error('GET /users error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Create user (owner only)
router.post('/', requireRole('Dueño'), async (req, res) => {
  try {
    const { username, password, roleName } = req.body || {};
    const out = await createUser({ username, password, roleName });
    res.status(201).json(out);
  } catch (err) {
    const code = err.status || 500;
    res.status(code).json({ message: err.message || 'Error interno' });
  }
});

module.exports = router;


