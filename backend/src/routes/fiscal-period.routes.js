const express = require('express');
const { requireRole } = require('../middleware/auth');
const { dataSource } = require('../db/data-source');

const router = express.Router();

router.get('/', requireRole('Due\u00f1o', 'Contador'), async (req, res) => {
  try {
    const year = Number(req.query.year);
    const repo = dataSource.getRepository('FiscalPeriod');
    const where = Number.isFinite(year) ? { Year: year } : {};
    const rows = await repo.find({ where, order: { Year: 'DESC', Month: 'ASC' } });
    res.json(rows);
  } catch (err) {
    console.error('GET /fiscal-periods error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.post('/open', requireRole('Due\u00f1o', 'Contador'), async (req, res) => {
  try {
    const year = Number(req.body?.year);
    const month = Number(req.body?.month);
    if (!Number.isInteger(year) || year < 2000) return res.status(400).json({ message: 'Year invalido' });
    if (!Number.isInteger(month) || month < 1 || month > 12) return res.status(400).json({ message: 'Month invalido' });
    const repo = dataSource.getRepository('FiscalPeriod');
    let period = await repo.findOne({ where: { Year: year, Month: month } });
    if (!period) {
      period = repo.create({ Year: year, Month: month, Closed: false });
    } else {
      period.Closed = false;
    }
    const saved = await repo.save(period);
    res.json(saved);
  } catch (err) {
    console.error('POST /fiscal-periods/open error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.post('/close', requireRole('Due\u00f1o', 'Contador'), async (req, res) => {
  try {
    const year = Number(req.body?.year);
    const month = Number(req.body?.month);
    if (!Number.isInteger(year) || year < 2000) return res.status(400).json({ message: 'Year invalido' });
    if (!Number.isInteger(month) || month < 1 || month > 12) return res.status(400).json({ message: 'Month invalido' });
    const repo = dataSource.getRepository('FiscalPeriod');
    const period = await repo.findOne({ where: { Year: year, Month: month } });
    if (!period) return res.status(404).json({ message: 'Periodo no encontrado' });
    period.Closed = true;
    const saved = await repo.save(period);
    res.json(saved);
  } catch (err) {
    console.error('POST /fiscal-periods/close error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

module.exports = router;
