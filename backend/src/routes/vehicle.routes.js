const express = require('express');
const {
  listVehicles,
  getVehicle,
  createVehicle,
  updateVehicle,
  removeVehicle,
} = require('../services/vehicle.service');
const { requireRole } = require('../middleware/auth');
const { logAction } = require('../services/audit.service');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const skip = parseInt(req.query.skip || '0', 10);
    const take = Math.min(parseInt(req.query.take || '50', 10), 100);
    const items = await listVehicles({ skip, take });
    res.json(items);
  } catch (err) {
    console.error('GET /vehicles error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const v = await getVehicle(req.params.id);
    if (!v) return res.status(404).json({ message: 'No encontrado' });
    res.json(v);
  } catch (err) {
    console.error('GET /vehicles/:id error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Crear vehículo: Dueño o Contador
router.post('/', requireRole('Dueño', 'Contador'), async (req, res) => {
  try {
    const v = await createVehicle(req.body);
    await logAction({ userId: req.user?.id, action: 'CREATE', entity: 'Vehicle', entityId: v.VehicleId, dataAfter: v, ip: req.ip });
    res.status(201).json(v);
  } catch (err) {
    console.error('POST /vehicles error:', err);
    res.status(400).json({ message: 'Datos inválidos' });
  }
});

// Actualizar: Dueño o Contador
router.put('/:id', requireRole('Dueño', 'Contador'), async (req, res) => {
  try {
    const before = await getVehicle(req.params.id);
    const v = await updateVehicle(req.params.id, req.body);
    await logAction({ userId: req.user?.id, action: 'UPDATE', entity: 'Vehicle', entityId: v?.VehicleId || req.params.id, dataBefore: before, dataAfter: v, ip: req.ip });
    res.json(v);
  } catch (err) {
    console.error('PUT /vehicles/:id error:', err);
    res.status(400).json({ message: 'Datos inválidos' });
  }
});

// Eliminar: Dueño
router.delete('/:id', requireRole('Dueño'), async (req, res) => {
  try {
    const before = await getVehicle(req.params.id);
    await removeVehicle(req.params.id);
    await logAction({ userId: req.user?.id, action: 'DELETE', entity: 'Vehicle', entityId: req.params.id, dataBefore: before, ip: req.ip });
    res.status(204).end();
  } catch (err) {
    console.error('DELETE /vehicles/:id error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

module.exports = router;
