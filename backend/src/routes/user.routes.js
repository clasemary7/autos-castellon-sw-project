const express = require('express');
const { createUser, listUsers, setUserActive, updateUser } = require('../services/user.service');
const { requireRole } = require('../middleware/auth');
const { logAction } = require('../services/audit.service');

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

// Enable / disable user (admin username only)
router.patch('/:id/status', requireRole('Dueño'), async (req, res) => {
  try {
    if ((req.user?.username || '').trim().toLowerCase() !== 'admin') {
      return res.status(403).json({ message: 'Solo el usuario admin puede activar o desactivar usuarios' });
    }
    if (typeof req.body?.isActive !== 'boolean') {
      return res.status(400).json({ message: 'isActive debe ser booleano' });
    }
    const before = (await listUsers()).find((u) => u.id === req.params.id) || null;
    const out = await setUserActive({ userId: req.params.id, isActive: req.body.isActive });
    await logAction({
      userId: req.user?.id,
      action: 'UPDATE',
      entity: 'User',
      entityId: req.params.id,
      dataBefore: before,
      dataAfter: out,
      ip: req.ip,
    });
    res.json(out);
  } catch (err) {
    const code = err.status || 500;
    res.status(code).json({ message: err.message || 'Error interno' });
  }
});

router.put('/:id', requireRole('Dueño'), async (req, res) => {
  try {
    if ((req.user?.username || '').trim().toLowerCase() !== 'admin') {
      return res.status(403).json({ message: 'Solo el usuario admin puede editar usuarios' });
    }
    const before = (await listUsers()).find((u) => u.id === req.params.id) || null;
    const { username, password, roleName } = req.body || {};
    const out = await updateUser({ userId: req.params.id, username, password, roleName });
    await logAction({
      userId: req.user?.id,
      action: 'UPDATE',
      entity: 'User',
      entityId: req.params.id,
      dataBefore: before,
      dataAfter: out,
      ip: req.ip,
    });
    res.json(out);
  } catch (err) {
    const code = err.status || 500;
    res.status(code).json({ message: err.message || 'Error interno' });
  }
});

module.exports = router;
