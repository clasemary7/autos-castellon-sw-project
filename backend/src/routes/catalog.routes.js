const express = require('express');
const router = express.Router();

router.get('/vehicle-status', async (req, res) => {
  try {
    const repo = req.app.get('ds').getRepository('VehicleStatus');
    const rows = await repo.find({ order: { StatusId: 'ASC' } });
    res.json(rows);
  } catch (err) {
    console.error('GET /catalogs/vehicle-status error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

module.exports = router;

