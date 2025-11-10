const express = require('express');
const { createPurchase, listPurchases, getPurchaseBalance, addPurchasePayment } = require('../services/purchase.service');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

// Listar compras
router.get('/', requireRole('Dueño','Contador'), async (req, res) => {
  try {
    const items = await listPurchases({ vehicleId: req.query.vehicleId });
    res.json(items);
  } catch (err) {
    console.error('GET /purchases error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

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

// Balance de compra
router.get('/:id/balance', requireRole('Dueño','Contador'), async (req, res) => {
  try {
    const out = await getPurchaseBalance(req.params.id);
    res.json(out);
  } catch (err) {
    console.error('GET /purchases/:id/balance error:', err);
    res.status(err.status||500).json({ message: err.message || 'Error interno' });
  }
});

// Pago de compra (AP -> CASH/BANK)
router.post('/:id/payments', requireRole('Dueño','Contador'), async (req, res) => {
  try {
    const out = await addPurchasePayment(req.params.id, req.body);
    res.status(201).json(out);
  } catch (err) {
    console.error('POST /purchases/:id/payments error:', err);
    res.status(err.status||400).json({ message: err.message || 'Datos inválidos' });
  }
});

module.exports = router;

