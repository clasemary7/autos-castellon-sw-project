const express = require('express');
const { dataSource } = require('../db/data-source');
const { listPDF, currency, formatDate } = require('../services/pdf.service');
const { workbookFromTable, sendWorkbook } = require('../services/excel.service');

const router = express.Router();

function sum(arr) {
  return arr.reduce((total, item) => total + Number(item || 0), 0);
}

function normalizeAmount(type, debit, credit) {
  const d = Number(debit || 0);
  const c = Number(credit || 0);
  if (type === 'ASSET' || type === 'COGS' || type === 'EXPENSE') return d - c;
  return c - d;
}

function buildDateWhere(alias, from, to) {
  const vals = [];
  let clause = '1=1';
  if (from) {
    vals.push(from);
    clause += ` AND ${alias}."Fecha" >= $${vals.length}`;
  }
  if (to) {
    vals.push(to);
    clause += ` AND ${alias}."Fecha" <= $${vals.length}`;
  }
  return { clause, vals };
}

function buildIncomeQuery({ from, to, clientId, sellerId }) {
  const { clause, vals } = buildDateWhere('j', from, to);
  let where = clause;
  let saleJoin = '';
  if (clientId || sellerId) {
    saleJoin = 'LEFT JOIN ac."Sale" s ON s."SaleId" = j."RefId" AND j."RefType" = \'SALE\'';
    if (clientId) {
      vals.push(clientId);
      where += ` AND (j."RefType" <> 'SALE' OR s."ClientId" = $${vals.length})`;
    }
    if (sellerId) {
      vals.push(sellerId);
      where += ` AND (j."RefType" <> 'SALE' OR s."VendedorId" = $${vals.length})`;
    }
  }
  return { where, vals, saleJoin };
}

function toIsoDay(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function parsePeriodRange(fromPeriod, toPeriod) {
  const periodPattern = /^\d{4}-\d{2}$/;
  const startPeriod = periodPattern.test(fromPeriod || '') ? fromPeriod : null;
  const endPeriod = periodPattern.test(toPeriod || '') ? toPeriod : startPeriod;
  if (!startPeriod || !endPeriod || startPeriod > endPeriod) return null;
  const [fromYear, fromMonth] = startPeriod.split('-').map(Number);
  const [toYear, toMonth] = endPeriod.split('-').map(Number);
  const from = `${startPeriod}-01`;
  const toDate = new Date(Date.UTC(toYear, toMonth, 0));
  const to = toDate.toISOString().slice(0, 10);
  return {
    from,
    to,
    fromPeriod: startPeriod,
    toPeriod: endPeriod,
    months: ((toYear - fromYear) * 12) + (toMonth - fromMonth) + 1,
  };
}

function previousRange(from, to) {
  const start = toIsoDay(from);
  const end = toIsoDay(to);
  if (!start || !end) return null;
  const startDate = new Date(start);
  const endDate = new Date(end);
  const diff = endDate.getTime() - startDate.getTime();
  const prevTo = new Date(startDate.getTime() - 24 * 3600 * 1000);
  const prevFrom = new Date(prevTo.getTime() - diff);
  return { from: prevFrom.toISOString().slice(0, 10), to: prevTo.toISOString().slice(0, 10) };
}

const incomeBucketConfig = {
  revenue: {
    core: { label: 'Ingresos principales', matcher: /^400/ },
    financial: { label: 'Ingresos financieros', matcher: /^410/ },
    other: { label: 'Otros ingresos', matcher: /^420/ },
  },
  cogs: {
    cogs: { label: 'Costo de ventas', matcher: /^500/ },
  },
  expenses: {
    operational: { label: 'Gastos operativos', matcher: /^510/ },
    administrative: { label: 'Gastos administrativos', matcher: /^520/ },
    sales: { label: 'Gastos de ventas', matcher: /^530/ },
    taxes: { label: 'Impuestos', matcher: /^540/ },
    other: { label: 'Otros gastos', matcher: null },
  },
};

const incomeLayout = [
  { section: 'revenue', bucket: 'core', title: 'Ingresos' },
  { section: 'revenue', bucket: 'financial', title: 'Ingresos' },
  { section: 'revenue', bucket: 'other', title: 'Ingresos' },
  { section: 'cogs', bucket: 'cogs', title: 'Costo de Ventas' },
  { section: 'expenses', bucket: 'operational', title: 'Gastos' },
  { section: 'expenses', bucket: 'administrative', title: 'Gastos' },
  { section: 'expenses', bucket: 'sales', title: 'Gastos' },
  { section: 'expenses', bucket: 'other', title: 'Gastos' },
  { section: 'expenses', bucket: 'taxes', title: 'Impuestos' },
];

function resolveIncomeBucket(code, type) {
  for (const [section, buckets] of Object.entries(incomeBucketConfig)) {
    for (const [bucket, config] of Object.entries(buckets)) {
      if (config.matcher && config.matcher.test(code)) {
        return { section, bucket, label: config.label };
      }
    }
  }
  if (type === 'REVENUE') return { section: 'revenue', bucket: 'other', label: incomeBucketConfig.revenue.other.label };
  if (type === 'COGS') return { section: 'cogs', bucket: 'cogs', label: incomeBucketConfig.cogs.cogs.label };
  if (type === 'EXPENSE') return { section: 'expenses', bucket: 'other', label: incomeBucketConfig.expenses.other.label };
  return null;
}

function formatPercent(value) {
  if (value == null || Number.isNaN(value)) return '';
  return `${(value * 100).toFixed(1)}%`;
}

function buildIncomeRows(data) {
  const rows = [];
  let currentSection = null;
  incomeLayout.forEach(({ section, bucket, title }) => {
    const bucketData = data.sections?.[section]?.breakdown?.[bucket];
    if (!bucketData || Math.abs(bucketData.total) < 0.005) return;
    if (currentSection !== title) {
      rows.push({ label: title.toUpperCase(), amount: null, ratio: null, isHeader: true });
      currentSection = title;
    }
    rows.push({ label: bucketData.label, amount: bucketData.total, ratio: bucketData.ratio });
    (bucketData.accounts || []).forEach((acc) => {
      rows.push({ label: `  ${acc.code} - ${acc.name}`, amount: acc.amount, ratio: null });
    });
  });
  const revenue = data.totals?.revenue || 0;
  const toRatio = (amount) => (revenue ? Number((amount / revenue).toFixed(4)) : null);
  rows.push({ label: 'Utilidad Bruta', amount: data.totals?.grossProfit || 0, ratio: toRatio(data.totals?.grossProfit || 0) });
  rows.push({ label: 'Gastos Operativos', amount: data.metrics?.operatingExpenses || 0, ratio: toRatio(data.metrics?.operatingExpenses || 0) });
  rows.push({ label: 'EBITDA', amount: data.metrics?.ebitda || 0, ratio: toRatio(data.metrics?.ebitda || 0) });
  rows.push({ label: 'Utilidad de Operación', amount: data.metrics?.operatingIncome || 0, ratio: toRatio(data.metrics?.operatingIncome || 0) });
  rows.push({ label: 'Otros Ingresos', amount: data.metrics?.otherIncome || 0, ratio: toRatio(data.metrics?.otherIncome || 0) });
  rows.push({ label: 'Otros Gastos', amount: data.metrics?.otherExpenses || 0, ratio: toRatio(data.metrics?.otherExpenses || 0) });
  rows.push({ label: 'Utilidad antes de Impuestos', amount: data.metrics?.pretaxIncome || 0, ratio: toRatio(data.metrics?.pretaxIncome || 0) });
  rows.push({ label: 'Impuestos', amount: data.metrics?.taxes || 0, ratio: toRatio(data.metrics?.taxes || 0) });
  rows.push({ label: 'Utilidad Neta', amount: data.metrics?.netIncome || 0, ratio: toRatio(data.metrics?.netIncome || 0) });
  return rows;
}

function buildComparativeSummary(current, previous, prevRange) {
  if (!previous || !prevRange) return null;
  const revenueDelta = Number((current.totals.revenue - previous.totals.revenue).toFixed(2));
  const netDelta = Number((current.totals.netIncome - previous.totals.netIncome).toFixed(2));
  return {
    from: prevRange.from,
    to: prevRange.to,
    totals: previous.totals,
    deltas: {
      revenue: revenueDelta,
      netIncome: netDelta,
    },
    growth: {
      revenuePct: previous.totals.revenue ? Number((revenueDelta / previous.totals.revenue).toFixed(4)) : null,
      netIncomePct: previous.totals.netIncome ? Number((netDelta / previous.totals.netIncome).toFixed(4)) : null,
    },
  };
}

function buildAuditNotes(data) {
  const notes = [];
  if (!data || !data.totals) return notes;
  const revenue = Number(data.totals.revenue || 0);
  const gross = Number(data.totals.grossProfit || 0);
  const net = Number(data.totals.netIncome || 0);
  const gmPct = revenue ? Number((gross / revenue).toFixed(4)) : null;
  if (gmPct != null && gmPct < 0.2) {
    notes.push('Margen bruto inferior al 20%: revisar precios de venta y costos asociados.');
  } else if (gmPct != null && gmPct > 0.35) {
    notes.push('Margen bruto saludable (>35%), considerar reinvertir en inventario de alta rotación.');
  }
  if (net < 0) {
    notes.push('Utilidad neta negativa: verificar gastos extraordinarios o variaciones en ventas.');
  } else if (revenue && net / revenue < 0.05) {
    notes.push('Utilidad neta menor al 5% de ingresos; optimiza gastos administrativos y de venta.');
  }
  const expenseBuckets = data.sections?.expenses?.breakdown || {};
  let worstBucket = null;
  Object.entries(expenseBuckets).forEach(([key, bucket]) => {
    if (!bucket) return;
    if (!worstBucket || (bucket.ratio || 0) > (worstBucket.ratio || 0)) {
      worstBucket = { key, ratio: bucket.ratio || 0, label: bucket.label, amount: bucket.total };
    }
  });
  if (worstBucket && worstBucket.ratio > 0.3) {
    notes.push(`La categoría de "${worstBucket.label}" representa ${(worstBucket.ratio * 100).toFixed(1)}% de los ingresos.`);
  }
  const taxes = Number(data.metrics?.taxes || 0);
  if (taxes > 0 && taxes > net * 0.5) {
    notes.push('La carga de impuestos supera el 50% de la utilidad neta.');
  }
  return notes.slice(0, 4);
}

async function balanceFromGL(atDate) {
  const at = atDate || new Date().toISOString().slice(0, 10);
  const sql = `
    SELECT a."Code", a."Name", a."Type",
           SUM(COALESCE(l."Debit",0)) AS debit,
           SUM(COALESCE(l."Credit",0)) AS credit
    FROM ac."JournalLine" l
    JOIN ac."JournalEntry" j ON j."JournalId" = l."JournalId"
    JOIN ac."Account" a ON a."AccountId" = l."AccountId"
    WHERE j."Fecha" <= $1
    GROUP BY a."Code", a."Name", a."Type"
    ORDER BY a."Code" ASC`;

  const rows = await dataSource.query(sql, [at]);
  const groups = { assets: [], liabilities: [], equity: [] };
  const mapType = { ASSET: 'assets', LIABILITY: 'liabilities', EQUITY: 'equity' };

  rows.forEach((r) => {
    const group = mapType[r.Type];
    if (!group) return;
    const amount = Number(normalizeAmount(r.Type, r.debit, r.credit).toFixed(2));
    if (Math.abs(amount) < 0.005) return;
    groups[group].push({ code: r.Code, name: r.Name, amount });
  });

  const total = (items) => Number(items.reduce((s, i) => s + i.amount, 0).toFixed(2));
  const totals = {
    assets: total(groups.assets),
    liabilities: total(groups.liabilities),
    equity: total(groups.equity),
  };
  if (!totals.equity) {
    totals.equity = Number((totals.assets - totals.liabilities).toFixed(2));
  }

  return { at, groups, totals };
}

async function trialBalance(atDate) {
  const at = atDate || new Date().toISOString().slice(0, 10);
  const sql = `
    SELECT a."Code", a."Name",
           SUM(COALESCE(l."Debit",0)) AS debit,
           SUM(COALESCE(l."Credit",0)) AS credit
    FROM ac."JournalLine" l
    JOIN ac."JournalEntry" j ON j."JournalId" = l."JournalId"
    JOIN ac."Account" a ON a."AccountId" = l."AccountId"
    WHERE j."Fecha" <= $1
    GROUP BY a."Code", a."Name"
    ORDER BY a."Code" ASC`;
  const rows = await dataSource.query(sql, [at]);
  const mapped = rows.map(r => {
    const debit = Number(r.debit || 0);
    const credit = Number(r.credit || 0);
    return {
      Code: r.Code,
      Name: r.Name,
      Debit: Number(debit.toFixed(2)),
      Credit: Number(credit.toFixed(2)),
      Balance: Number((debit - credit).toFixed(2)),
    };
  });
  const totals = mapped.reduce((acc, r) => {
    acc.debit += r.Debit;
    acc.credit += r.Credit;
    acc.balance += r.Balance;
    return acc;
  }, { debit: 0, credit: 0, balance: 0 });
  totals.debit = Number(totals.debit.toFixed(2));
  totals.credit = Number(totals.credit.toFixed(2));
  totals.balance = Number(totals.balance.toFixed(2));
  return { at, rows: mapped, totals };
}

async function trialBalanceDates() {
  const rows = await dataSource.query(`
    SELECT j."Fecha"
    FROM ac."JournalEntry" j
    WHERE j."Fecha" IS NOT NULL
  `);
  const uniqueDates = Array.from(new Set(
    rows
      .map((row) => {
        const raw = row.Fecha;
        if (!raw) return null;
        if (raw instanceof Date) return raw.toISOString().slice(0, 10);
        const value = String(raw);
        if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
      })
      .filter(Boolean)
  ));
  return uniqueDates.sort((a, b) => b.localeCompare(a));
}

async function trialBalanceEntries({ code, from, to }) {
  if (!code || typeof code !== 'string') return [];
  const vals = [code];
  let where = 'a."Code" = $1';
  let i = 2;
  if (from) { where += ` AND j."Fecha" >= $${i++}`; vals.push(from); }
  if (to) { where += ` AND j."Fecha" <= $${i++}`; vals.push(to); }
  const sql = `
    SELECT j."JournalId", j."Fecha", j."Concepto",
           l."Debit", l."Credit", l."Nota", j."RefType", j."RefId"
    FROM ac."JournalLine" l
    JOIN ac."JournalEntry" j ON j."JournalId" = l."JournalId"
    JOIN ac."Account" a ON a."AccountId" = l."AccountId"
    WHERE ${where}
    ORDER BY j."Fecha" DESC, j."JournalId" DESC`;
  return dataSource.query(sql, vals);
}

async function inventoryRotationPeriods() {
  const rows = await dataSource.query(`
    SELECT DISTINCT TO_CHAR(date_trunc('month', m."Fecha"), 'YYYY-MM') AS period
    FROM (
      SELECT v."FechaIngreso" AS "Fecha"
      FROM ac."Vehicle" v
      WHERE v."FechaIngreso" IS NOT NULL
      UNION
      SELECT s."Fecha" AS "Fecha"
      FROM ac."Sale" s
      WHERE s."Fecha" IS NOT NULL
    ) m
    ORDER BY period DESC
  `);
  const formatter = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return rows
    .map((row) => row.period)
    .filter(Boolean)
    .map((period) => {
      const date = new Date(`${period}-01T00:00:00Z`);
      const label = formatter.format(date);
      return {
        value: period,
        label: label.charAt(0).toUpperCase() + label.slice(1),
      };
    });
}

async function inventoryRotationByPeriod({ fromPeriod, toPeriod }) {
  const range = parsePeriodRange(fromPeriod, toPeriod);
  if (!range) {
    const err = new Error('Periodo inválido');
    err.status = 400;
    throw err;
  }

  const soldParams = [range.from, range.to];
  const soldRows = await dataSource.query(`
    SELECT COUNT(*)::int AS cnt
    FROM ac."Sale" s
    WHERE s."Fecha" >= $1 AND s."Fecha" <= $2
  `, soldParams);

  const daysRows = await dataSource.query(`
    SELECT AVG(GREATEST((s."Fecha"::date - v."FechaIngreso"::date), 0)) AS avgdays
    FROM ac."Sale" s
    JOIN ac."Vehicle" v ON v."VehicleId" = s."VehicleId"
    WHERE s."Fecha" >= $1 AND s."Fecha" <= $2
  `, soldParams);

  const openingRows = await dataSource.query(`
    SELECT COUNT(*)::int AS cnt
    FROM ac."Vehicle" v
    WHERE v."FechaIngreso" < $1
      AND NOT EXISTS (
        SELECT 1
        FROM ac."Sale" s
        WHERE s."VehicleId" = v."VehicleId"
          AND s."Fecha" < $1
      )
  `, [range.from]);

  const closingRows = await dataSource.query(`
    SELECT COUNT(*)::int AS cnt
    FROM ac."Vehicle" v
    WHERE v."FechaIngreso" <= $1
      AND NOT EXISTS (
        SELECT 1
        FROM ac."Sale" s
        WHERE s."VehicleId" = v."VehicleId"
          AND s."Fecha" <= $1
      )
  `, [range.to]);

  const vehiclesSold = Number(soldRows[0]?.cnt || 0);
  const avgDaysInInventory = Number(daysRows[0]?.avgdays || 0);
  const openingInventory = Number(openingRows[0]?.cnt || 0);
  const closingInventory = Number(closingRows[0]?.cnt || 0);
  const averageInventory = Number((((openingInventory + closingInventory) / 2) || 0).toFixed(2));
  const turnoverRatio = averageInventory > 0 ? Number((vehiclesSold / averageInventory).toFixed(2)) : null;
  const annualizedRotation = avgDaysInInventory > 0 ? Number((365 / avgDaysInInventory).toFixed(2)) : null;

  return {
    fromPeriod: range.fromPeriod,
    toPeriod: range.toPeriod,
    from: range.from,
    to: range.to,
    months: range.months,
    vehiclesSold,
    openingInventory,
    closingInventory,
    averageInventory,
    turnoverRatio,
    avgDaysInInventory,
    annualizedRotation,
  };
}

async function incomeFromGL({ from, to, clientId, sellerId } = {}) {
  const { where, vals, saleJoin } = buildIncomeQuery({ from, to, clientId, sellerId });
  const rows = await dataSource.query(`
    SELECT a."Code", a."Name", a."Type",
           SUM(COALESCE(l."Debit",0)) AS debit,
           SUM(COALESCE(l."Credit",0)) AS credit
    FROM ac."JournalLine" l
    JOIN ac."JournalEntry" j ON j."JournalId" = l."JournalId"
    JOIN ac."Account" a ON a."AccountId" = l."AccountId"
    ${saleJoin}
    WHERE ${where}
    GROUP BY a."Code", a."Name", a."Type"
    ORDER BY a."Code" ASC
  `, vals);

  const sections = {
    revenue: { total: 0, breakdown: {} },
    cogs: { total: 0, breakdown: {} },
    expenses: { total: 0, breakdown: {} },
  };

  rows.forEach((r) => {
    const amount = Number(normalizeAmount(r.Type, r.debit, r.credit).toFixed(2));
    if (Math.abs(amount) < 0.005) return;
    const bucket = resolveIncomeBucket(r.Code, r.Type);
    if (!bucket) return;
    const section = sections[bucket.section];
    if (!section.breakdown[bucket.bucket]) {
      section.breakdown[bucket.bucket] = { label: bucket.label, total: 0, accounts: [] };
    }
    section.breakdown[bucket.bucket].total += amount;
    section.breakdown[bucket.bucket].accounts.push({
      code: r.Code,
      name: r.Name,
      amount,
    });
  });

  Object.values(sections).forEach((section) => {
    const total = Object.values(section.breakdown).reduce((sum, b) => sum + Number(b.total || 0), 0);
    section.total = Number(total.toFixed(2));
    Object.values(section.breakdown).forEach((bucket) => {
      bucket.total = Number(Number(bucket.total || 0).toFixed(2));
    });
  });

  const revenueTotal = sections.revenue.total || 0;
  Object.values(sections).forEach((section) => {
    Object.values(section.breakdown).forEach((bucket) => {
      bucket.ratio = revenueTotal ? Number((bucket.total / revenueTotal).toFixed(4)) : null;
    });
  });

  const totals = {
    revenue: sections.revenue.total,
    cogs: sections.cogs.total,
    expenses: sections.expenses.total,
  };
  const grossProfit = Number((totals.revenue - totals.cogs).toFixed(2));
  totals.grossProfit = grossProfit;

  const operatingExpenses = sections.expenses.total;
  const ebitda = Number((grossProfit - operatingExpenses).toFixed(2));
  const operatingIncome = ebitda;
  const otherIncome = 0;
  const otherExpenses = 0;
  const pretaxIncome = Number((operatingIncome + otherIncome - otherExpenses).toFixed(2));
  const taxes = 0;
  const netIncome = pretaxIncome;
  totals.netIncome = netIncome;

  const metrics = {
    operatingExpenses,
    otherExpenses,
    otherIncome,
    ebitda,
    operatingIncome,
    pretaxIncome,
    taxes,
    netIncome,
    expenseRatios: {
      operational: revenueTotal ? Number((operatingExpenses / revenueTotal).toFixed(4)) : null,
      administrative: null,
      sales: null,
      taxes: null,
      other: null,
    },
  };

  const auditNotes = buildAuditNotes({ sections, totals, metrics });

  return { from: from || null, to: to || null, sections, totals, metrics, auditNotes };
}
// Compras por periodo (JSON)

// Detalle de asientos por cuenta en la balanza
router.get('/trial-balance/:code/entries', async (req, res) => {
  try {
    const code = req.params.code;
    const { from, to } = req.query;
    const rows = await trialBalanceEntries({ code, from, to });
    res.json(rows);
  } catch (err) {
    console.error('GET /reports/trial-balance/:code/entries error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/purchases', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = []; let i = 1; let where = '1=1';
    if (from) { where += ` AND p."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { where += ` AND p."Fecha" <= $${i++}`; vals.push(to); }
    const sql = `
      SELECT p."PurchaseId", p."Fecha", p."Proveedor", p."CostoTotal", p."NumeroRecibo", v."Marca", v."Modelo", v."Placa", v."NumeroChasis", v."NumeroMotor"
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
      SELECT p."PurchaseId", p."Fecha", p."Proveedor", p."CostoTotal", p."NumeroRecibo", v."Marca", v."Modelo", v."Placa", v."NumeroChasis", v."NumeroMotor"
      FROM ac."Purchase" p
      LEFT JOIN ac."Vehicle" v ON v."VehicleId" = p."VehicleId"
      WHERE ${where}
      ORDER BY p."Fecha" DESC`;
    const rows = await dataSource.query(sql, vals);
    listPDF(res, 'Reporte de Compras', [
      { header: 'Fecha', width: 90, get: r => formatDate(r.Fecha) },
      { header: 'Vehiculo', width: 140, get: r => `${r.Marca || ''} ${r.Modelo || ''}`.trim() },
      { header: 'Placa', width: 90, get: r => r.Placa || '' },
      { header: 'Chasis', width: 110, get: r => r.NumeroChasis || '' },
      { header: 'Motor', width: 110, get: r => r.NumeroMotor || '' },
      { header: 'Proveedor', width: 120, get: r => r.Proveedor || '' },
      { header: 'Costo', width: 80, get: r => `C$ ${currency(r.CostoTotal)}` },
      { header: 'Recibo', width: 120, get: r => r.NumeroRecibo || '' },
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
      SELECT p."PurchaseId", p."Fecha", p."Proveedor", p."CostoTotal", p."NumeroRecibo", v."Marca", v."Modelo", v."Placa", v."NumeroChasis", v."NumeroMotor"
      FROM ac."Purchase" p
      LEFT JOIN ac."Vehicle" v ON v."VehicleId" = p."VehicleId"
      WHERE ${where}
      ORDER BY p."Fecha" DESC`;
    const rows = await dataSource.query(sql, vals);
    const cols = [
      { header: 'Fecha', get: r => formatDate(r.Fecha) },
      { header: 'Vehiculo', get: r => `${r.Marca || ''} ${r.Modelo || ''}`.trim() },
      { header: 'Placa', get: r => r.Placa || '' },
      { header: 'Chasis', get: r => r.NumeroChasis || '' },
      { header: 'Motor', get: r => r.NumeroMotor || '' },
      { header: 'Proveedor', get: r => r.Proveedor || '' },
      { header: 'Costo', get: r => Number(r.CostoTotal || 0) },
      { header: 'Recibo', get: r => r.NumeroRecibo || '' },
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
    const range = {
      from: req.query.from,
      to: req.query.to,
      clientId: req.query.clientId || null,
      sellerId: req.query.sellerId || null,
    };
    const data = await incomeFromGL(range);
    let comparatives = null;
    const prev = previousRange(range.from, range.to);
    if (prev) {
      const prevData = await incomeFromGL({ ...prev, clientId: range.clientId, sellerId: range.sellerId });
      comparatives = buildComparativeSummary(data, prevData, prev);
    }
    res.json({ ...data, comparatives });
  } catch (err) {
    console.error('GET /reports/income-statement error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Estado de Resultados (PDF)
router.get('/income-statement/pdf', async (req, res) => {
  try {
    const range = {
      from: req.query.from,
      to: req.query.to,
      clientId: req.query.clientId || null,
      sellerId: req.query.sellerId || null,
    };
    const data = await incomeFromGL(range);
    let comparativesRows = [];
    const prev = previousRange(range.from, range.to);
    if (prev) {
      const prevData = await incomeFromGL({ ...prev, clientId: range.clientId, sellerId: range.sellerId });
      const comp = buildComparativeSummary(data, prevData, prev);
      if (comp) {
        comparativesRows = [
          { Concepto: `Ingresos periodo anterior (${comp.from} - ${comp.to})`, Valor: `C$ ${currency(comp.totals.revenue)}`, Porcentaje: '' },
          { Concepto: `Variación ingresos`, Valor: `C$ ${currency(comp.deltas.revenue)} (${formatPercent(comp.growth.revenuePct)})`, Porcentaje: '' },
          { Concepto: `Utilidad neta periodo anterior`, Valor: `C$ ${currency(comp.totals.netIncome)}`, Porcentaje: '' },
          { Concepto: `Variación utilidad neta`, Valor: `C$ ${currency(comp.deltas.netIncome)} (${formatPercent(comp.growth.netIncomePct)})`, Porcentaje: '' },
        ];
      }
    }
    const detailRows = buildIncomeRows(data).map((row) => ({
      Concepto: row.label,
      Valor: row.amount == null ? '' : `C$ ${currency(row.amount)}`,
      Porcentaje: row.ratio == null ? '' : formatPercent(row.ratio),
    }));
    listPDF(res, 'Estado de Resultados (GL)', [
      { header: 'Concepto', width: 220, get: (r) => r.Concepto },
      { header: 'Valor', width: 120, get: (r) => r.Valor },
      { header: '% Ingresos', width: 90, get: (r) => r.Porcentaje },
    ], [...detailRows, ...comparativesRows]);
  } catch (err) {
    console.error('GET /reports/income-statement/pdf error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Estado de Resultados (XLSX)
router.get('/income-statement/xlsx', async (req, res) => {
  try {
    const range = {
      from: req.query.from,
      to: req.query.to,
      clientId: req.query.clientId || null,
      sellerId: req.query.sellerId || null,
    };
    const data = await incomeFromGL(range);
    const detailRows = buildIncomeRows(data).map((row) => ({
      Concepto: row.label,
      Valor: Number(row.amount || 0),
      Porcentaje: row.ratio != null ? Number(row.ratio) : null,
    }));
    let comparativesRows = [];
    const prev = previousRange(range.from, range.to);
    if (prev) {
      const prevData = await incomeFromGL(prev);
      const comp = buildComparativeSummary(data, prevData, prev);
      if (comp) {
        comparativesRows = [
          { Concepto: `Ingresos periodo anterior (${comp.from} - ${comp.to})`, Valor: Number(comp.totals.revenue || 0), Porcentaje: null },
          { Concepto: 'Variación ingresos', Valor: Number(comp.deltas.revenue || 0), Porcentaje: comp.growth.revenuePct },
          { Concepto: 'Utilidad neta periodo anterior', Valor: Number(comp.totals.netIncome || 0), Porcentaje: null },
          { Concepto: 'Variación utilidad neta', Valor: Number(comp.deltas.netIncome || 0), Porcentaje: comp.growth.netIncomePct },
        ];
      }
    }
    const cols = [
      { header: 'Concepto', get: (r) => r.Concepto },
      { header: 'Valor', get: (r) => Number(r.Valor || 0) },
      { header: '% Ingresos', get: (r) => (r.Porcentaje != null ? Number(r.Porcentaje) : null) },
    ];
    const wb = workbookFromTable('EstadoResultados-GL', cols, [...detailRows, ...comparativesRows]);
    sendWorkbook(res, wb, 'estado-resultados.xlsx');
  } catch (err) {
    console.error('GET /reports/income-statement/xlsx error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Balance General (JSON)
router.get('/balance-sheet', async (req, res) => {
  try {
    const data = await balanceFromGL(req.query.at);
    res.json(data);
  } catch (err) {
    console.error('GET /reports/balance-sheet error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Balance General (PDF)
router.get('/balance-sheet/pdf', async (req, res) => {
  try {
    const data = await balanceFromGL(req.query.at);
    const sections = [
      { key: 'assets', label: 'Activos' },
      { key: 'liabilities', label: 'Pasivos' },
      { key: 'equity', label: 'Patrimonio' },
    ];
    const rows = [];
    sections.forEach((section) => {
      rows.push({ Grupo: section.label.toUpperCase(), Nombre: '', Valor: '' });
      (data.groups[section.key] || []).forEach((acc) => {
        rows.push({
          Grupo: '',
          Nombre: `${acc.code} - ${acc.name}`,
          Valor: `C$ ${currency(acc.amount)}`,
        });
      });
      rows.push({
        Grupo: '',
        Nombre: `Subtotal ${section.label}`,
        Valor: `C$ ${currency(data.totals[section.key] || 0)}`,
      });
    });
    listPDF(res, `Balance General (GL) al ${data.at}`, [
      { header: 'Grupo', width: 120, get: (r) => r.Grupo },
      { header: 'Cuenta', width: 220, get: (r) => r.Nombre },
      { header: 'Valor', width: 140, get: (r) => r.Valor },
    ], rows);
  } catch (err) {
    console.error('GET /reports/balance-sheet/pdf error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Estado de Resultados desde Mayor (GL)
router.get('/income-statement/gl', async (req, res) => {
  try {
    const data = await incomeFromGL({
      from: req.query.from,
      to: req.query.to,
      clientId: req.query.clientId || null,
      sellerId: req.query.sellerId || null,
    });
    res.json(data);
  } catch (err) {
    console.error('GET /reports/income-statement/gl error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/filters', async (_req, res) => {
  try {
    const clients = await dataSource.query('SELECT "ClientId","Name" FROM ac."Client" ORDER BY "Name" ASC');
    const sellers = await dataSource.query(`
      SELECT u."UserId", COALESCE(u."Username", '') AS "Name"
      FROM ac."User" u
      LEFT JOIN ac."Role" r ON r."RoleId" = u."RoleId"
      WHERE r."Name" ILIKE 'Vendedor%'
      ORDER BY "Name" ASC
    `);
    res.json({ clients, sellers });
  } catch (err) {
    console.error('GET /reports/filters error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/inventory-rotation-periods', async (_req, res) => {
  try {
    const periods = await inventoryRotationPeriods();
    res.json(periods);
  } catch (err) {
    console.error('GET /reports/inventory-rotation-periods error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/inventory-rotation', async (req, res) => {
  try {
    const data = await inventoryRotationByPeriod({
      fromPeriod: req.query.fromPeriod,
      toPeriod: req.query.toPeriod,
    });
    res.json(data);
  } catch (err) {
    console.error('GET /reports/inventory-rotation error:', err);
    res.status(err.status || 500).json({ message: err.status === 400 ? err.message : 'Error interno' });
  }
});

// Balance General desde Mayor (GL)
router.get('/balance-sheet/gl', async (req, res) => {
  try {
    const data = await balanceFromGL(req.query.at);
    res.json(data);
  } catch (err) {
    console.error('GET /reports/balance-sheet/gl error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Balance General (XLSX)

// Trial balance (balanza de comprobacion)
router.get('/trial-balance', async (req, res) => {
  try {
    const data = await trialBalance(req.query.at);
    res.json(data);
  } catch (err) {
    console.error('GET /reports/trial-balance error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/trial-balance-dates', async (_req, res) => {
  try {
    const dates = await trialBalanceDates();
    res.json(dates);
  } catch (err) {
    console.error('GET /reports/trial-balance-dates error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/trial-balance/pdf', async (req, res) => {
  try {
    const data = await trialBalance(req.query.at);
    listPDF(res, 'Balanza de Comprobacion', [
      { header: 'Codigo', width: 90, get: r => r.Code },
      { header: 'Cuenta', width: 200, get: r => r.Name },
      { header: 'Debe', width: 90, get: r => currency(r.Debit) },
      { header: 'Haber', width: 90, get: r => currency(r.Credit) },
      { header: 'Balance', width: 90, get: r => currency(r.Balance) },
    ], data.rows);
  } catch (err) {
    console.error('GET /reports/trial-balance/pdf error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/trial-balance/xlsx', async (req, res) => {
  try {
    const data = await trialBalance(req.query.at);
    const cols = [
      { header: 'Codigo', get: r => r.Code },
      { header: 'Cuenta', get: r => r.Name },
      { header: 'Debe', get: r => r.Debit },
      { header: 'Haber', get: r => r.Credit },
      { header: 'Balance', get: r => r.Balance },
    ];
    const wb = workbookFromTable('Balanza', cols, data.rows);
    sendWorkbook(res, wb, 'balanza-comprobacion.xlsx');
  } catch (err) {
    console.error('GET /reports/trial-balance/xlsx error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});


// Detalle de asientos por cuenta en la balanza
router.get('/trial-balance/:code/entries', async (req, res) => {
  try {
    const code = req.params.code;
    const { from, to } = req.query;
    const rows = await trialBalanceEntries({ code, from, to });
    res.json(rows);
  } catch (err) {
    console.error('GET /reports/trial-balance/:code/entries error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/balance-sheet/xlsx', async (req, res) => {
  try {
    const data = await balanceFromGL(req.query.at);
    const sections = [
      { key: 'assets', label: 'Activos' },
      { key: 'liabilities', label: 'Pasivos' },
      { key: 'equity', label: 'Patrimonio' },
    ];
    const rows = [];
    sections.forEach((section) => {
      rows.push({ Grupo: section.label.toUpperCase(), Cuenta: '', Valor: null });
      (data.groups[section.key] || []).forEach((acc) => {
        rows.push({ Grupo: '', Cuenta: `${acc.code} - ${acc.name}`, Valor: Number(acc.amount) });
      });
      rows.push({ Grupo: '', Cuenta: `Subtotal ${section.label}`, Valor: Number(data.totals[section.key] || 0) });
    });
    const cols = [
      { header: 'Grupo', get: (r) => r.Grupo },
      { header: 'Cuenta', get: (r) => r.Cuenta },
      { header: 'Valor', get: (r) => Number(r.Valor || 0) },
    ];
    const wb = workbookFromTable('BalanceGeneral-GL', cols, rows);
    sendWorkbook(res, wb, 'balance-general.xlsx');
  } catch (err) {
    console.error('GET /reports/balance-sheet/xlsx error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});
