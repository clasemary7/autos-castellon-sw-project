const express = require('express');
const { postJournal } = require('../services/accounting.service');

const router = express.Router();

// Catálogo de cuentas contables
router.get('/accounts', async (req, res) => {
  try {
    const ds = req.app.get('ds');
    const repo = ds.getRepository('Account');
    const rows = await repo.find({ where: { IsActive: true }, order: { Code: 'ASC' } });
    // Fallback: algunos motores pueden guardar null en IsActive
    const out = rows.length ? rows : await repo.find({ order: { Code: 'ASC' } });
    res.json(out);
  } catch (err) {
    console.error('GET /journal/accounts error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Listado de asientos (resumen)
router.get('/', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = []; let i = 1; let where = '1=1';
    if (from) { where += ` AND e."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND e."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT e."JournalId", e."Fecha", e."Concepto",
             SUM(l."Debit") AS "TotalDebit",
             SUM(l."Credit") AS "TotalCredit"
      FROM ac."JournalEntry" e
      JOIN ac."JournalLine" l ON l."JournalId" = e."JournalId"
      WHERE ${where}
      GROUP BY e."JournalId", e."Fecha", e."Concepto"
      ORDER BY e."Fecha" DESC, e."JournalId" DESC`;
    const rows = await req.app.get('ds').query(sql, vals);
    res.json(rows);
  } catch (err) {
    console.error('GET /journal error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Detalle de un asiento
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const sql = `
      SELECT l."LineId", l."AccountId", a."Code", a."Name", l."Debit", l."Credit", l."Nota"
      FROM ac."JournalLine" l
      LEFT JOIN ac."Account" a ON a."AccountId" = l."AccountId"
      WHERE l."JournalId" = $1
      ORDER BY l."LineId" ASC`;
    const rows = await req.app.get('ds').query(sql, [id]);
    res.json(rows);
  } catch (err) {
    console.error('GET /journal/:id error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Crear asiento manual
router.post('/', async (req, res) => {
  try {
    const { Fecha, Concepto, lines } = req.body || {};
    const result = await postJournal({ Fecha, Concepto, lines });
    res.status(201).json(result);
  } catch (err) {
    console.error('POST /journal error:', err);
    res.status(400).json({ message: err.message || 'No se pudo crear asiento' });
  }
});

module.exports = router;
