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

router.get('/expense-categories', async (req, res) => {
  try {
    const ds = req.app.get('ds');
    const rows = await ds.query('SELECT "CategoryId","Name" FROM ac."ExpenseCategory" ORDER BY "CategoryId" ASC');
    res.json(rows);
  } catch (err) {
    console.error('GET /catalogs/expense-categories error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/sale-types', async (req, res) => {
  try {
    const ds = req.app.get('ds');
    const rows = await ds.query('SELECT "TypeId","Name" FROM ac."SaleType" ORDER BY "TypeId" ASC');
    res.json(rows);
  } catch (err) {
    console.error('GET /catalogs/sale-types error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/payment-methods', async (req, res) => {
  try {
    const ds = req.app.get('ds');
    const rows = await ds.query('SELECT "MethodId","Name" FROM ac."PaymentMethod" ORDER BY "MethodId" ASC');
    res.json(rows);
  } catch (err) {
    console.error('GET /catalogs/payment-methods error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

module.exports = router;

