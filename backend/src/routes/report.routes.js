const express = require('express');
const { dataSource } = require('../db/data-source');
const { listPDF, currency, formatDate } = require('../services/pdf.service');
const { workbookFromTable, sendWorkbook } = require('../services/excel.service');

const router = express.Router();

// Compras por periodo (JSON)
router.get('/purchases', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = []; let i = 1; let where = '1=1';
    if (from) { where += ` AND p."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND p."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT p."PurchaseId", p."Fecha", p."Proveedor", p."CostoTotal", v."Marca", v."Modelo"
      FROM ac."Purchase" p
      LEFT JOIN ac."Vehicle" v ON v."VehicleId" = p."VehicleId"
      WHERE ${where}
      ORDER BY p."Fecha" DESC`;
    const rows = await dataSource.query(sql, vals);
    res.json(rows);
  } catch (err) {
    console.error('GET /reports/purchases error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Compras por periodo (PDF)
router.get('/purchases/pdf', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = []; let i = 1; let where = '1=1';
    if (from) { where += ` AND p."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND p."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT p."PurchaseId", p."Fecha", p."Proveedor", p."CostoTotal", v."Marca", v."Modelo"
      FROM ac."Purchase" p
      LEFT JOIN ac."Vehicle" v ON v."VehicleId" = p."VehicleId"
      WHERE ${where}
      ORDER BY p."Fecha" DESC`;
    const rows = await dataSource.query(sql, vals);
    listPDF(res, 'Reporte de Compras', [
      { header: 'Fecha', width: 90, get: r => formatDate(r.Fecha) },
      { header: 'Vehículo', width: 140, get: r => `${r.Marca || ''} ${r.Modelo || ''}`.trim() },
      { header: 'Proveedor', width: 120, get: r => r.Proveedor || '' },
      { header: 'Costo', width: 80, get: r => `C$ ${currency(r.CostoTotal)}` },
      { header: 'CompraId', width: 150, get: r => r.PurchaseId },
    ], rows);
  } catch (err) {
    console.error('GET /reports/purchases/pdf error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Compras por periodo (XLSX)
router.get('/purchases/xlsx', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = []; let i = 1; let where = '1=1';
    if (from) { where += ` AND p."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND p."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT p."PurchaseId", p."Fecha", p."Proveedor", p."CostoTotal", v."Marca", v."Modelo"
      FROM ac."Purchase" p
      LEFT JOIN ac."Vehicle" v ON v."VehicleId" = p."VehicleId"
      WHERE ${where}
      ORDER BY p."Fecha" DESC`;
    const rows = await dataSource.query(sql, vals);
    const cols = [
      { header: 'Fecha', get: r => formatDate(r.Fecha) },
      { header: 'Vehículo', get: r => `${r.Marca || ''} ${r.Modelo || ''}`.trim() },
      { header: 'Proveedor', get: r => r.Proveedor || '' },
      { header: 'Costo', get: r => Number(r.CostoTotal || 0) },
      { header: 'CompraId', get: r => r.PurchaseId },
    ];
    const wb = workbookFromTable('Compras', cols, rows);
    sendWorkbook(res, wb, 'reporte-compras.xlsx');
  } catch (err) {
    console.error('GET /reports/purchases/xlsx error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});
// Ventas por periodo (JSON)
router.get('/sales', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = [];
    let where = '1=1';
    let i = 1;
    if (from) { where += ` AND s."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND s."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT s."SaleId", s."Fecha", s."Precio", v."Marca", v."Modelo", st."Name" AS "Tipo"
      FROM ac."Sale" s
      LEFT JOIN ac."Vehicle" v ON v."VehicleId" = s."VehicleId"
      LEFT JOIN ac."SaleType" st ON st."TypeId" = s."TypeId"
      WHERE ${where}
      ORDER BY s."Fecha" DESC
    `;
    const rows = await dataSource.query(sql, vals);
    res.json(rows);
  } catch (err) {
    console.error('GET /reports/sales error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Ventas por periodo (PDF)
router.get('/sales/pdf', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = [];
    let where = '1=1';
    let i = 1;
    if (from) { where += ` AND s."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND s."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT s."SaleId", s."Fecha", s."Precio", v."Marca", v."Modelo", st."Name" AS "Tipo"
      FROM ac."Sale" s
      LEFT JOIN ac."Vehicle" v ON v."VehicleId" = s."VehicleId"
      LEFT JOIN ac."SaleType" st ON st."TypeId" = s."TypeId"
      WHERE ${where}
      ORDER BY s."Fecha" DESC
    `;
    const rows = await dataSource.query(sql, vals);
    listPDF(res, 'Reporte de Ventas', [
      { header: 'Fecha', width: 90, get: r => formatDate(r.Fecha) },
      { header: 'Vehículo', width: 140, get: r => `${r.Marca || ''} ${r.Modelo || ''}`.trim() },
      { header: 'Tipo', width: 90, get: r => r.Tipo ?? r.tipo ?? '' },
      { header: 'Precio', width: 80, get: r => `C$ ${currency(r.Precio)}` },
      { header: 'VentaId', width: 150, get: r => r.SaleId },
    ], rows);
  } catch (err) {
    console.error('GET /reports/sales/pdf error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Ventas por periodo (XLSX)
router.get('/sales/xlsx', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = []; let i = 1; let where = '1=1';
    if (from) { where += ` AND s."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND s."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT s."SaleId", s."Fecha", s."Precio", v."Marca", v."Modelo", st."Name" AS "Tipo"
      FROM ac."Sale" s
      LEFT JOIN ac."Vehicle" v ON v."VehicleId" = s."VehicleId"
      LEFT JOIN ac."SaleType" st ON st."TypeId" = s."TypeId"
      WHERE ${where}
      ORDER BY s."Fecha" DESC
    `;
    const rows = await dataSource.query(sql, vals);
    const cols = [
      { header: 'Fecha', get: r => formatDate(r.Fecha) },
      { header: 'Vehículo', get: r => `${r.Marca || ''} ${r.Modelo || ''}`.trim() },
      { header: 'Tipo', get: r => r.Tipo ?? r.tipo ?? '' },
      { header: 'Precio', get: r => Number(r.Precio || 0) },
      { header: 'VentaId', get: r => r.SaleId },
    ];
    const wb = workbookFromTable('Ventas', cols, rows);
    sendWorkbook(res, wb, 'reporte-ventas.xlsx');
  } catch (err) {
    console.error('GET /reports/sales/xlsx error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Gastos por periodo (JSON)
router.get('/expenses', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = [];
    let where = '1=1'; let i = 1;
    if (from) { where += ` AND e."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND e."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT e."ExpenseId", e."Fecha", e."Monto", c."Name" AS "Categoria",
             v."Marca", v."Modelo", e."Nota" AS "Nota"
      FROM ac."Expense" e
      LEFT JOIN ac."ExpenseCategory" c ON c."CategoryId" = e."CategoryId"
      LEFT JOIN ac."Vehicle" v ON v."VehicleId" = e."VehicleId"
      WHERE ${where}
      ORDER BY e."Fecha" DESC
    `;
    const rows = await dataSource.query(sql, vals);
    res.json(rows);
  } catch (err) {
    console.error('GET /reports/expenses error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Gastos por periodo (PDF)
router.get('/expenses/pdf', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = [];
    let where = '1=1'; let i = 1;
    if (from) { where += ` AND e."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND e."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT e."ExpenseId", e."Fecha", e."Monto", c."Name" AS "Categoria",
             v."Marca", v."Modelo"
      FROM ac."Expense" e
      LEFT JOIN ac."ExpenseCategory" c ON c."CategoryId" = e."CategoryId"
      LEFT JOIN ac."Vehicle" v ON v."VehicleId" = e."VehicleId"
      WHERE ${where}
      ORDER BY e."Fecha" DESC
    `;
    const rows = await dataSource.query(sql, vals);
    listPDF(res, 'Reporte de Gastos', [
      { header: 'Fecha', width: 90, get: r => formatDate(r.Fecha) },
      { header: 'Vehículo', width: 140, get: r => `${r.Marca || ''} ${r.Modelo || ''}`.trim() || 'General' },
      { header: 'Categoría', width: 120, get: r => r.Categoria ?? r.categoria ?? '' },
      { header: 'Nota', width: 160, get: r => {
        const txt = (r.Nota ?? r.nota ?? '').toString();
        return txt.length > 120 ? txt.slice(0, 120) + '…' : txt;
      } },
      { header: 'Monto', width: 80, get: r => `C$ ${currency(r.Monto)}` },
      { header: 'Id', width: 150, get: r => r.ExpenseId },
    ], rows);
  } catch (err) {
    console.error('GET /reports/expenses/pdf error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Gastos por periodo (XLSX)
router.get('/expenses/xlsx', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = []; let i = 1; let where = '1=1';
    if (from) { where += ` AND e."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND e."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT e."ExpenseId", e."Fecha", e."Monto", c."Name" AS "Categoria",
             v."Marca", v."Modelo", e."Nota" AS "Nota"
      FROM ac."Expense" e
      LEFT JOIN ac."ExpenseCategory" c ON c."CategoryId" = e."CategoryId"
      LEFT JOIN ac."Vehicle" v ON v."VehicleId" = e."VehicleId"
      WHERE ${where}
      ORDER BY e."Fecha" DESC
    `;
    const rows = await dataSource.query(sql, vals);
    const cols = [
      { header: 'Fecha', get: r => formatDate(r.Fecha) },
      { header: 'Vehículo', get: r => `${r.Marca || ''} ${r.Modelo || ''}`.trim() || 'General' },
      { header: 'Categoría', get: r => r.Categoria ?? r.categoria ?? '' },
      { header: 'Nota', get: r => r.Nota ?? r.nota ?? '' },
      { header: 'Monto', get: r => Number(r.Monto || 0) },
      { header: 'Id', get: r => r.ExpenseId },
    ];
    const wb = workbookFromTable('Gastos', cols, rows);
    sendWorkbook(res, wb, 'reporte-gastos.xlsx');
  } catch (err) {
    console.error('GET /reports/expenses/xlsx error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

module.exports = router;
// Estado de Resultados (JSON)
router.get('/income-statement', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = []; let where = '1=1'; let i = 1;
    if (from) { where += ` AND j."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND j."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT a."Type" AS type,
             SUM(COALESCE(l."Debit",0)) AS debit,
             SUM(COALESCE(l."Credit",0)) AS credit
      FROM ac."JournalLine" l
      JOIN ac."JournalEntry" j ON j."JournalId"=l."JournalId"
      JOIN ac."Account" a ON a."AccountId"=l."AccountId"
      WHERE ${where}
      GROUP BY a."Type"`;
    const rows = await dataSource.query(sql, vals);
    const m = Object.fromEntries(rows.map(r => [r.type, { d: Number(r.debit||0), c: Number(r.credit||0) }]));
    const revenue = (m.REVENUE ? m.REVENUE.c - m.REVENUE.d : 0);
    const cogs = (m.COGS ? m.COGS.d - m.COGS.c : 0);
    const expenses = (m.EXPENSE ? m.EXPENSE.d - m.EXPENSE.c : 0);
    const grossProfit = revenue - cogs; const netIncome = grossProfit - expenses;
    res.json({ from: from||null, to: to||null, revenue, cogs, grossProfit, expenses, netIncome });
  } catch (err) {
    console.error('GET /reports/income-statement error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Estado de Resultados (PDF)
router.get('/income-statement/pdf', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = []; let i = 1; let whereSale = '1=1';
    if (from) { whereSale += ` AND s."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { whereSale += ` AND s."Fecha" <= $${i++}`; vals.push(to); }
    const revenue = Number((await dataSource.query(`SELECT COALESCE(SUM(s."Precio"),0) AS rev FROM ac."Sale" s WHERE ${whereSale}`, vals))[0]?.rev || 0);
    const cogs = Number((await dataSource.query(`SELECT COALESCE(SUM(v."Costo"),0) AS cogs FROM ac."Sale" s JOIN ac."Vehicle" v ON v."VehicleId"=s."VehicleId" WHERE ${whereSale}`, vals))[0]?.cogs || 0);
    const expVals = []; let j = 1; let whereExp='1=1'; if (from) { whereExp+=` AND e."Fecha" >= $${j++}`; expVals.push(from);} if (to) { whereExp+=` AND e."Fecha" <= $${j++}`; expVals.push(to);} 
    const expenses = Number((await dataSource.query(`SELECT COALESCE(SUM(e."Monto"),0) AS exp FROM ac."Expense" e WHERE ${whereExp}`, expVals))[0]?.exp || 0);
    const rows = [
      { Etiqueta:'Ingresos', Valor:`C$ ${currency(revenue)}` },
      { Etiqueta:'Costo de Ventas', Valor:`C$ ${currency(cogs)}` },
      { Etiqueta:'Utilidad Bruta', Valor:`C$ ${currency(revenue-cogs)}` },
      { Etiqueta:'Gastos', Valor:`C$ ${currency(expenses)}` },
      { Etiqueta:'Utilidad Neta', Valor:`C$ ${currency(revenue - cogs - expenses)}` },
    ];
    listPDF(res, 'Estado de Resultados', [
      { header:'Concepto', width: 200, get:r=>r.Etiqueta },
      { header:'Valor', width: 200, get:r=>r.Valor },
    ], rows);
  } catch (err) {
    console.error('GET /reports/income-statement/pdf error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Estado de Resultados (XLSX)
router.get('/income-statement/xlsx', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = []; let i = 1; let where = '1=1';
    if (from) { where += ` AND s."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND s."Fecha" <= $${i++}`; vals.push(to); }
    const revenue = Number((await dataSource.query(`SELECT COALESCE(SUM("Precio"),0) AS t FROM ac."Sale" s WHERE ${where}`, vals))[0]?.t || 0);
    const costSql = `SELECT COALESCE(SUM(v."Costo"),0) AS t FROM ac."Sale" s JOIN ac."Vehicle" v ON v."VehicleId"=s."VehicleId" WHERE ${where}`;
    const cogs = Number((await dataSource.query(costSql, vals))[0]?.t || 0);
    const whereE = where.replaceAll('s."Fecha"', 'e."Fecha"');
    const expenses = Number((await dataSource.query(`SELECT COALESCE(SUM("Monto"),0) AS t FROM ac."Expense" e WHERE ${whereE}`, vals))[0]?.t || 0);
    const rows = [
      { Etiqueta:'Ingresos', Valor: revenue },
      { Etiqueta:'Costo de Ventas', Valor: cogs },
      { Etiqueta:'Utilidad Bruta', Valor: revenue - cogs },
      { Etiqueta:'Gastos', Valor: expenses },
      { Etiqueta:'Utilidad Neta', Valor: revenue - cogs - expenses },
    ];
    const cols = [
      { header:'Concepto', get:r=>r.Etiqueta },
      { header:'Valor', get:r=>Number(r.Valor||0) },
    ];
    const wb = workbookFromTable('EstadoResultados', cols, rows);
    sendWorkbook(res, wb, 'estado-resultados.xlsx');
  } catch (err) {
    console.error('GET /reports/income-statement/xlsx error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Balance General (JSON)
router.get('/balance-sheet', async (req, res) => {
  try {
    const at = req.query.at || new Date().toISOString().slice(0,10);
    // Caja aprox: cobros - (gastos + compras)
    const cashIn = Number((await dataSource.query('SELECT COALESCE(SUM("Monto"),0) AS t FROM ac."Payment" WHERE "Fecha" <= $1',[at]))[0]?.t || 0);
    const expenses = Number((await dataSource.query('SELECT COALESCE(SUM("Monto"),0) AS t FROM ac."Expense" WHERE "Fecha" <= $1',[at]))[0]?.t || 0);
    const purchases = Number((await dataSource.query('SELECT COALESCE(SUM("CostoTotal"),0) AS t FROM ac."Purchase" WHERE "Fecha" <= $1',[at]))[0]?.t || 0);
    const cash = cashIn - (expenses + purchases);

    // Cuentas por cobrar (ventas a crédito - pagos aplicados)
    const creditType = (await dataSource.query('SELECT "TypeId" FROM ac."SaleType" WHERE "Name"=$1',[ 'CRÉDITO' ]))[0];
    let receivables = 0;
    if (creditType) {
      const creditSales = Number((await dataSource.query('SELECT COALESCE(SUM("Precio"),0) AS t FROM ac."Sale" WHERE "TypeId"=$1 AND "Fecha" <= $2',[creditType.TypeId, at]))[0]?.t || 0);
      const payments = Number((await dataSource.query('SELECT COALESCE(SUM(p."Monto"),0) AS t FROM ac."Payment" p JOIN ac."Sale" s ON s."SaleId"=p."SaleId" WHERE s."TypeId"=$1 AND p."Fecha" <= $2',[creditType.TypeId, at]))[0]?.t || 0);
      receivables = creditSales - payments;
    }

    // Inventario: costo de vehículos no vendidos a la fecha
    const inventory = Number((await dataSource.query(`
      SELECT COALESCE(SUM(v."Costo"),0) AS t
      FROM ac."Vehicle" v
      WHERE NOT EXISTS (
        SELECT 1 FROM ac."Sale" s WHERE s."VehicleId" = v."VehicleId" AND s."Fecha" <= $1
      )
    `,[at]))[0]?.t || 0);

    const assets = cash + receivables + inventory;
    const liabilities = 0; // no modelado
    const equity = assets - liabilities;
    res.json({ at, assets: { cash, receivables, inventory }, liabilities, equity, totals: { assets, liabilities, equity } });
  } catch (err) {
    console.error('GET /reports/balance-sheet error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Balance General (PDF)
router.get('/balance-sheet/pdf', async (req, res) => {
  try {
    const at = req.query.at || new Date().toISOString().slice(0,10);
    // GL-based export (overrides operational calc below)
    try {
      const glSql = `
        SELECT a."AccountId", a."Code", a."Name", a."Type",
               SUM(COALESCE(l."Debit",0)) AS debit,
               SUM(COALESCE(l."Credit",0)) AS credit
        FROM ac."JournalLine" l
        JOIN ac."JournalEntry" j ON j."JournalId"=l."JournalId"
        JOIN ac."Account" a ON a."AccountId"=l."AccountId"
        WHERE j."Fecha" <= $1
        GROUP BY a."AccountId", a."Code", a."Name", a."Type"
        ORDER BY a."Code"`;
      const rowsDb = await dataSource.query(glSql, [at]);
      const accts = rowsDb
        .filter(r => ['ASSET','LIABILITY','EQUITY'].includes(r.Type))
        .map(r => ({
          Grupo: r.Type === 'ASSET' ? 'Activos' : (r.Type === 'LIABILITY' ? 'Pasivos' : 'Patrimonio'),
          Nombre: `${r.Code} - ${r.Name}`,
          Balance: r.Type === 'ASSET' ? Number(r.debit||0) - Number(r.credit||0) : Number(r.credit||0) - Number(r.debit||0),
        }));
      const sum = (g) => accts.filter(a => a.Grupo === g).reduce((s,a)=>s + a.Balance, 0);
      const assets = sum('Activos');
      const liabilities = sum('Pasivos');
      const equity = sum('Patrimonio');
      const rows = [
        ...accts.map(a => ({ Grupo: a.Grupo, Nombre: a.Nombre, Valor: `C$ ${currency(a.Balance)}` })),
        { Grupo:'', Nombre:'', Valor:'' },
        { Grupo:'Activos', Nombre:'TOTAL', Valor:`C$ ${currency(assets)}` },
        { Grupo:'Pasivos', Nombre:'TOTAL', Valor:`C$ ${currency(liabilities)}` },
        { Grupo:'Patrimonio', Nombre:'TOTAL', Valor:`C$ ${currency(equity)}` },
      ];
      listPDF(res, `Balance General (GL) al ${at}`, [
        { header:'Grupo', width:120, get:r=>r.Grupo },
        { header:'Cuenta', width:220, get:r=>r.Nombre },
        { header:'Valor', width:140, get:r=>r.Valor },
      ], rows);
      return; // Do not fall back to operational calc
    } catch(_) { /* fall back below on error */ }
    const cashIn = Number((await dataSource.query('SELECT COALESCE(SUM("Monto"),0) AS t FROM ac."Payment" WHERE "Fecha" <= $1',[at]))[0]?.t || 0);
    const expenses = Number((await dataSource.query('SELECT COALESCE(SUM("Monto"),0) AS t FROM ac."Expense" WHERE "Fecha" <= $1',[at]))[0]?.t || 0);
    const purchases = Number((await dataSource.query('SELECT COALESCE(SUM("CostoTotal"),0) AS t FROM ac."Purchase" WHERE "Fecha" <= $1',[at]))[0]?.t || 0);
    const cash = cashIn - (expenses + purchases);
    const creditType = (await dataSource.query('SELECT "TypeId" FROM ac."SaleType" WHERE "Name"=$1',[ 'CRÉDITO' ]))[0];
    let receivables = 0; if (creditType){
      const creditSales = Number((await dataSource.query('SELECT COALESCE(SUM("Precio"),0) AS t FROM ac."Sale" WHERE "TypeId"=$1 AND "Fecha" <= $2',[creditType.TypeId, at]))[0]?.t || 0);
      const payments = Number((await dataSource.query('SELECT COALESCE(SUM(p."Monto"),0) AS t FROM ac."Payment" p JOIN ac."Sale" s ON s."SaleId"=p."SaleId" WHERE s."TypeId"=$1 AND p."Fecha" <= $2',[creditType.TypeId, at]))[0]?.t || 0);
      receivables = creditSales - payments;
    }
    const inventory = Number((await dataSource.query(`SELECT COALESCE(SUM(v."Costo"),0) AS t FROM ac."Vehicle" v WHERE NOT EXISTS (SELECT 1 FROM ac."Sale" s WHERE s."VehicleId"=v."VehicleId" AND s."Fecha" <= $1)`,[at]))[0]?.t || 0);
    const assets = cash + receivables + inventory; const liabilities = 0; const equity = assets - liabilities;
    const rows = [
      { Grupo:'Activos', Nombre:'Efectivo', Valor:`C$ ${currency(cash)}` },
      { Grupo:'Activos', Nombre:'Cuentas por Cobrar', Valor:`C$ ${currency(receivables)}` },
      { Grupo:'Activos', Nombre:'Inventario', Valor:`C$ ${currency(inventory)}` },
      { Grupo:'Pasivos', Nombre:'Total Pasivos', Valor:`C$ ${currency(liabilities)}` },
      { Grupo:'Patrimonio', Nombre:'Patrimonio (A-P)', Valor:`C$ ${currency(equity)}` },
    ];
    listPDF(res, `Balance General al ${at}`, [
      { header:'Grupo', width:120, get:r=>r.Grupo },
      { header:'Cuenta', width:200, get:r=>r.Nombre },
      { header:'Valor', width:160, get:r=>r.Valor },
    ], rows);
  } catch (err) {
    console.error('GET /reports/balance-sheet/pdf error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Estado de Resultados desde Mayor (GL)
router.get('/income-statement/gl', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = []; let where = '1=1'; let i=1;
    if (from) { where += ` AND j."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND j."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT a."Type", 
             SUM(COALESCE(l."Debit",0)) AS debit, 
             SUM(COALESCE(l."Credit",0)) AS credit
      FROM ac."JournalLine" l
      JOIN ac."JournalEntry" j ON j."JournalId"=l."JournalId"
      JOIN ac."Account" a ON a."AccountId"=l."AccountId"
      WHERE ${where}
      GROUP BY a."Type"
    `;
    const rows = await dataSource.query(sql, vals);
    const byType = Object.fromEntries(rows.map(r => [r.Type, { debit: Number(r.debit||0), credit: Number(r.credit||0) }]));
    const revenue = (byType.REVENUE ? byType.REVENUE.credit - byType.REVENUE.debit : 0);
    const cogs = (byType.COGS ? byType.COGS.debit - byType.COGS.credit : 0);
    const expenses = (byType.EXPENSE ? byType.EXPENSE.debit - byType.EXPENSE.credit : 0);
    res.json({ from: from||null, to: to||null, revenue, cogs, grossProfit: revenue - cogs, expenses, netIncome: revenue - cogs - expenses });
  } catch (err) {
    console.error('GET /reports/income-statement/gl error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Balance General desde Mayor (GL)
router.get('/balance-sheet/gl', async (req, res) => {
  try {
    const at = req.query.at || new Date().toISOString().slice(0,10);
    const sql = `
      SELECT a."AccountId", a."Code", a."Name", a."Type",
             SUM(COALESCE(l."Debit",0)) AS debit,
             SUM(COALESCE(l."Credit",0)) AS credit
      FROM ac."JournalLine" l
      JOIN ac."JournalEntry" j ON j."JournalId"=l."JournalId"
      JOIN ac."Account" a ON a."AccountId"=l."AccountId"
      WHERE j."Fecha" <= $1
      GROUP BY a."AccountId", a."Code", a."Name", a."Type"
      ORDER BY a."Code"`;
    const rows = await dataSource.query(sql, [at]);
    const accounts = rows.map(r => ({
      code: r.Code, name: r.Name, type: r.Type,
      debit: Number(r.debit||0), credit: Number(r.credit||0),
      balance: r.Type === 'ASSET' ? Number(r.debit||0) - Number(r.credit||0) : Number(r.credit||0) - Number(r.debit||0),
    }));
    const sum = (f) => accounts.filter(f).reduce((s,a)=>s+a.balance,0);
    const assets = sum(a=>a.type==='ASSET');
    const liabilities = sum(a=>a.type==='LIABILITY');
    let equity = sum(a=>a.type==='EQUITY');
    if (!equity && (assets || liabilities)) equity = assets - liabilities; // derivado si no hay cuentas de patrimonio
    res.json({ at, accounts, totals: { assets, liabilities, equity, assetsEq: assets, liabilitiesPlusEquity: liabilities + equity } });
  } catch (err) {
    console.error('GET /reports/balance-sheet/gl error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Balance General (XLSX)
router.get('/balance-sheet/xlsx', async (req, res) => {
  try {
    const at = req.query.at || new Date().toISOString().slice(0,10);
    // GL-based export (overrides operational calc below)
    try {
      const glSql = `
        SELECT a."AccountId", a."Code", a."Name", a."Type",
               SUM(COALESCE(l."Debit",0)) AS debit,
               SUM(COALESCE(l."Credit",0)) AS credit
        FROM ac."JournalLine" l
        JOIN ac."JournalEntry" j ON j."JournalId"=l."JournalId"
        JOIN ac."Account" a ON a."AccountId"=l."AccountId"
        WHERE j."Fecha" <= $1
        GROUP BY a."AccountId", a."Code", a."Name", a."Type"
        ORDER BY a."Code"`;
      const rowsDb = await dataSource.query(glSql, [at]);
      const accts = rowsDb
        .filter(r => ['ASSET','LIABILITY','EQUITY'].includes(r.Type))
        .map(r => ({
          Grupo: r.Type === 'ASSET' ? 'Activos' : (r.Type === 'LIABILITY' ? 'Pasivos' : 'Patrimonio'),
          Cuenta: `${r.Code} - ${r.Name}`,
          Valor: r.Type === 'ASSET' ? Number(r.debit||0) - Number(r.credit||0) : Number(r.credit||0) - Number(r.debit||0),
        }));
      const cols = [
        { header:'Grupo', get:r=>r.Grupo },
        { header:'Cuenta', get:r=>r.Cuenta },
        { header:'Valor', get:r=>Number(r.Valor||0) },
      ];
      const wb = workbookFromTable('BalanceGeneral(GL)', cols, accts);
      sendWorkbook(res, wb, 'balance-general.xlsx');
      return; // Do not fall back
    } catch(_) { /* fallback below */ }
    const cashIn = Number((await dataSource.query('SELECT COALESCE(SUM("Monto"),0) AS t FROM ac."Payment" WHERE "Fecha" <= $1',[at]))[0]?.t || 0);
    const expenses = Number((await dataSource.query('SELECT COALESCE(SUM("Monto"),0) AS t FROM ac."Expense" WHERE "Fecha" <= $1',[at]))[0]?.t || 0);
    const purchases = Number((await dataSource.query('SELECT COALESCE(SUM("CostoTotal"),0) AS t FROM ac."Purchase" WHERE "Fecha" <= $1',[at]))[0]?.t || 0);
    const cash = cashIn - (expenses + purchases);
    const creditType = (await dataSource.query('SELECT "TypeId" FROM ac."SaleType" WHERE "Name"=$1',[ 'CRÉDITO' ]))[0];
    let receivables = 0; if (creditType){
      const creditSales = Number((await dataSource.query('SELECT COALESCE(SUM("Precio"),0) AS t FROM ac."Sale" WHERE "TypeId"=$1 AND "Fecha" <= $2',[creditType.TypeId, at]))[0]?.t || 0);
      const payments = Number((await dataSource.query('SELECT COALESCE(SUM(p."Monto"),0) AS t FROM ac."Payment" p JOIN ac."Sale" s ON s."SaleId"=p."SaleId" WHERE s."TypeId"=$1 AND p."Fecha" <= $2',[creditType.TypeId, at]))[0]?.t || 0);
      receivables = creditSales - payments;
    }
    const inventory = Number((await dataSource.query(`SELECT COALESCE(SUM(v."Costo"),0) AS t FROM ac."Vehicle" v WHERE NOT EXISTS (SELECT 1 FROM ac."Sale" s WHERE s."VehicleId"=v."VehicleId" AND s."Fecha" <= $1)`,[at]))[0]?.t || 0);
    const liabilities = 0;
    const equity = cash + receivables + inventory - liabilities;
    const rows = [
      { Grupo:'Activos', Cuenta:'Efectivo', Valor: cash },
      { Grupo:'Activos', Cuenta:'Cuentas por Cobrar', Valor: receivables },
      { Grupo:'Activos', Cuenta:'Inventario', Valor: inventory },
      { Grupo:'Pasivos', Cuenta:'Total Pasivos', Valor: liabilities },
      { Grupo:'Patrimonio', Cuenta:'Patrimonio (A-P)', Valor: equity },
    ];
    const cols = [
      { header:'Grupo', get:r=>r.Grupo },
      { header:'Cuenta', get:r=>r.Cuenta },
      { header:'Valor', get:r=>Number(r.Valor||0) },
    ];
    const wb = workbookFromTable('BalanceGeneral', cols, rows);
    sendWorkbook(res, wb, 'balance-general.xlsx');
  } catch (err) {
    console.error('GET /reports/balance-sheet/xlsx error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});
