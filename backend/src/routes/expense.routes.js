const express = require('express');
const {
  listExpenses,
  getExpense,
  createExpense,
  updateExpense,
  removeExpense,
  summarizeByVehicle,
} = require('../services/expense.service');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const skip = parseInt(req.query.skip || '0', 10);
    const take = Math.min(parseInt(req.query.take || '50', 10), 100);
    const { vehicleId, from, to, categoryId } = req.query;
    const items = await listExpenses({ skip, take, vehicleId, from, to, categoryId });
    res.json(items);
  } catch (err) {
    console.error('GET /expenses error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Totales por vehículo
router.get('/summary/by-vehicle', async (req, res) => {
  try {
    const { from, to, categoryId } = req.query;
    const rows = await summarizeByVehicle({ from, to, categoryId });
    res.json(rows);
  } catch (err) {
    console.error('GET /expenses/summary/by-vehicle error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const e = await getExpense(req.params.id);
    if (!e) return res.status(404).json({ message: 'No encontrado' });
    res.json(e);
  } catch (err) {
    console.error('GET /expenses/:id error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Crear gasto: Dueño o Contador
router.post('/', requireRole('Dueño', 'Contador'), async (req, res) => {
  try {
    const e = await createExpense(req.body);
    res.status(201).json(e);
  } catch (err) {
    console.error('POST /expenses error:', err);
    res.status(400).json({ message: 'Datos inválidos' });
  }
});

// Actualizar: Dueño o Contador
router.put('/:id', requireRole('Dueño', 'Contador'), async (req, res) => {
  try {
    const e = await updateExpense(req.params.id, req.body);
    res.json(e);
  } catch (err) {
    console.error('PUT /expenses/:id error:', err);
    res.status(400).json({ message: 'Datos inválidos' });
  }
});

// Eliminar: Dueño
router.delete('/:id', requireRole('Dueño'), async (req, res) => {
  try {
    await removeExpense(req.params.id);
    res.status(204).end();
  } catch (err) {
    console.error('DELETE /expenses/:id error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

module.exports = router;
