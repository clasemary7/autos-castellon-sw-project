const express = require('express');
const { createPurchase } = require('../services/purchase.service');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

// Registrar compra (Dueño o Contador)
router.post('/', requireRole('Dueño', 'Contador'), async (req, res) => {
  try {
    const p = await createPurchase(req.body);
    res.status(201).json(p);
  } catch (err) {
    console.error('POST /purchases error:', err);
    res.status(err.status || 400).json({ message: err.message || 'Datos inválidos' });
  }
});

module.exports = router;

