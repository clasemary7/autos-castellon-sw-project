const express = require('express');
const router = express.Router();

const EXPENSE_CATEGORY_CANONICAL = new Map([
  ['TRAMITES', 'TRÁMITES'],
  ['MANTENIMIENTO', 'MANTENIMIENTO'],
  ['REPARACION', 'REPARACIÓN'],
  ['LAVADO', 'LAVADO'],
  ['OTROS', 'OTROS'],
]);

function normalizeCatalogLabel(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

function dedupeExpenseCategories(rows) {
  const grouped = new Map();

  for (const row of rows || []) {
    const key = normalizeCatalogLabel(row.Name);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(row);
  }

  const out = [];
  for (const [key, group] of grouped.entries()) {
    if (!group.length) continue;

    const canonicalName = EXPENSE_CATEGORY_CANONICAL.get(key);
    let keep = group.find((r) => canonicalName && r.Name === canonicalName);
    if (!keep) keep = group[0];

    out.push({
      CategoryId: keep.CategoryId,
      Name: canonicalName || keep.Name,
    });
  }

  out.sort((a, b) => Number(a.CategoryId) - Number(b.CategoryId));
  return out;
}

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
    res.json(dedupeExpenseCategories(rows));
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

