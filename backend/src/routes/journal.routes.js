const express = require('express');
const { postJournal } = require('../services/accounting.service');
const { requireRole } = require('../middleware/auth');
const { logAction } = require('../services/audit.service');
const { dataSource } = require('../db/data-source');

const router = express.Router();

// Catálogo de cuentas contables
router.get('/accounts', async (req, res) => {
  try {
    const repo = dataSource.getRepository('Account');
    const rows = await repo.find({ where: { IsActive: true }, order: { Code: 'ASC' } });
    const out = rows.length ? rows : await repo.find({ order: { Code: 'ASC' } });
    res.json(out);
  } catch (err) {
    console.error('GET /journal/accounts error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Crear cuenta contable
router.post('/accounts', requireRole('Due\u00f1o', 'Contador'), async (req, res) => {
  try {
    const { Code, Name, Type, ParentId, Level } = req.body || {};
    const code = String(Code || '').trim();
    const name = String(Name || '').trim();
    const type = String(Type || '').trim().toUpperCase();
    const level = String(Level || 'DETALLE').trim().toUpperCase();
    const allowed = new Set(['ASSET','LIABILITY','EQUITY','REVENUE','COGS','EXPENSE']);
    const allowedLevel = new Set(['MAYOR','SUBCUENTA','DETALLE']);
    if (!code) return res.status(400).json({ message: 'Codigo requerido' });
    if (!name) return res.status(400).json({ message: 'Nombre requerido' });
    if (!allowed.has(type)) return res.status(400).json({ message: 'Tipo invalido' });
    if (!allowedLevel.has(level)) return res.status(400).json({ message: 'Nivel invalido' });

    const repo = dataSource.getRepository('Account');
    const existing = await repo.findOne({ where: { Code: code } });
    if (existing) return res.status(400).json({ message: 'Codigo ya existe' });

    const entity = repo.create({
      Code: code,
      Name: name,
      Type: type,
      Level: level,
      ParentId: ParentId || null,
      IsActive: true,
    });
    const saved = await repo.save(entity);
    await logAction({ userId: req.user?.id, action: 'CREATE', entity: 'Account', entityId: saved.AccountId, dataAfter: saved, ip: req.ip });
    res.status(201).json(saved);
  } catch (err) {
    console.error('POST /journal/accounts error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Editar cuenta contable
router.put('/accounts/:id', requireRole('Due\u00f1o', 'Contador'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ message: 'AccountId invalido' });
    const { Code, Name, Type, ParentId, Level, IsActive } = req.body || {};
    const code = String(Code || '').trim();
    const name = String(Name || '').trim();
    const type = String(Type || '').trim().toUpperCase();
    const level = String(Level || 'DETALLE').trim().toUpperCase();
    const allowed = new Set(['ASSET','LIABILITY','EQUITY','REVENUE','COGS','EXPENSE']);
    const allowedLevel = new Set(['MAYOR','SUBCUENTA','DETALLE']);
    if (!code) return res.status(400).json({ message: 'Codigo requerido' });
    if (!name) return res.status(400).json({ message: 'Nombre requerido' });
    if (!allowed.has(type)) return res.status(400).json({ message: 'Tipo invalido' });
    if (!allowedLevel.has(level)) return res.status(400).json({ message: 'Nivel invalido' });
    const repo = dataSource.getRepository('Account');
    const exists = await repo.findOne({ where: { AccountId: id } });
    if (!exists) return res.status(404).json({ message: 'Cuenta no encontrada' });
    const dup = await repo.findOne({ where: { Code: code } });
    if (dup && dup.AccountId !== id) return res.status(400).json({ message: 'Codigo ya existe' });
    exists.Code = code;
    exists.Name = name;
    exists.Type = type;
    exists.Level = level;
    exists.ParentId = ParentId || null;
    if (IsActive !== undefined) exists.IsActive = Boolean(IsActive);
    const saved = await repo.save(exists);
    await logAction({ userId: req.user?.id, action: 'UPDATE', entity: 'Account', entityId: id, dataAfter: saved, ip: req.ip });
    res.json(saved);
  } catch (err) {
    console.error('PUT /journal/accounts/:id error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Desactivar cuenta contable
router.delete('/accounts/:id', requireRole('Due\u00f1o', 'Contador'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ message: 'AccountId invalido' });
    const repo = dataSource.getRepository('Account');
    const exists = await repo.findOne({ where: { AccountId: id } });
    if (!exists) return res.status(404).json({ message: 'Cuenta no encontrada' });
    exists.IsActive = false;
    await repo.save(exists);
    await logAction({ userId: req.user?.id, action: 'DELETE', entity: 'Account', entityId: id, dataAfter: { IsActive:false }, ip: req.ip });
    res.json({ success: true });
  } catch (err) {
    console.error('DELETE /journal/accounts/:id error:', err);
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
             e."SupportDocNumber", e."SupportDocDescription",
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
    const header = (await req.app.get('ds').query('SELECT * FROM ac."JournalEntry" WHERE "JournalId"=$1', [id]))[0];
    if (!header) return res.status(404).json({ message: 'No encontrado' });
    const sql = `
      SELECT l."LineId", l."AccountId", a."Code", a."Name", l."Debit", l."Credit", l."Nota"
      FROM ac."JournalLine" l
      LEFT JOIN ac."Account" a ON a."AccountId" = l."AccountId"
      WHERE l."JournalId" = $1
      ORDER BY l."LineId" ASC`;
    const rows = await req.app.get('ds').query(sql, [id]);
    res.json({ header, lines: rows });
  } catch (err) {
    console.error('GET /journal/:id error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Crear asiento manual (Dueño o Contador)
router.post('/', requireRole('Due\u00f1o', 'Contador'), async (req, res) => {
  try {
    const { Fecha, Concepto, lines, SupportDocNumber, SupportDocDescription } = req.body || {};
    const result = await postJournal({ Fecha, Concepto, lines, SupportDocNumber, SupportDocDescription });
    await logAction({
      userId: req.user?.id || null,
      action: 'CREATE',
      entity: 'Journal',
      entityId: result?.JournalId || null,
      dataAfter: { Fecha, Concepto, SupportDocNumber, SupportDocDescription, lineCount: Array.isArray(lines) ? lines.length : 0 },
      ip: req.ip,
    });
    res.status(201).json(result);
  } catch (err) {
    console.error('POST /journal error:', err);
    const msg = err.message || 'No se pudo crear asiento';
    const code = err.status || 400;
    res.status(code).json({ message: msg });
  }
});

// Editar asiento manual
router.put('/:id', requireRole('Due\u00f1o', 'Contador'), async (req, res) => {
  const { id } = req.params;
  try {
    const { Fecha, Concepto, lines, SupportDocNumber, SupportDocDescription } = req.body || {};
    if (!Array.isArray(lines) || lines.length < 2) throw new Error('Asiento sin lineas');
    // Validar con postJournal (crea temporalmente para validar); si pasa, borramos e insertamos
    await postJournal({ Fecha, Concepto, lines, SupportDocNumber, SupportDocDescription });
    const ds = req.app.get('ds');
    const dt = new Date(Fecha);
    const docNum = SupportDocNumber ? String(SupportDocNumber).trim() : null;
    const docDesc = SupportDocDescription ? String(SupportDocDescription).trim() : null;
    await ds.query('DELETE FROM ac."JournalLine" WHERE "JournalId"=$1', [id]);
    await ds.query('UPDATE ac."JournalEntry" SET "Fecha"=$1, "Concepto"=$2, "SupportDocNumber"=$3, "SupportDocDescription"=$4 WHERE "JournalId"=$5',
      [dt.toISOString(), Concepto, docNum, docDesc, id]);
    for (const l of lines) {
      await ds.query(
        'INSERT INTO ac."JournalLine"("JournalId","AccountId","Debit","Credit","Nota","VehicleId","ClientId") VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [id, Number(l.AccountId), Number(l.Debit || 0), Number(l.Credit || 0), l.Nota || null, l.VehicleId || null, l.ClientId || null]
      );
    }
    await logAction({ userId: req.user?.id, action: 'UPDATE', entity: 'Journal', entityId: id, dataAfter: { Fecha, Concepto }, ip: req.ip });
    res.json({ JournalId: id });
  } catch (err) {
    console.error('PUT /journal/:id error:', err);
    const msg = err.message || 'No se pudo actualizar';
    const code = err.status || 400;
    res.status(code).json({ message: msg });
  }
});

// Eliminar asiento manual
router.delete('/:id', requireRole('Due\u00f1o', 'Contador'), async (req, res) => {
  try {
    const { id } = req.params;
    const ds = req.app.get('ds');
    await ds.query('DELETE FROM ac."JournalEntry" WHERE "JournalId"=$1', [id]);
    await logAction({ userId: req.user?.id, action: 'DELETE', entity: 'Journal', entityId: id, ip: req.ip });
    res.json({ success: true });
  } catch (err) {
    console.error('DELETE /journal/:id error:', err);
    res.status(500).json({ message: 'No se pudo eliminar' });
  }
});

module.exports = router;
