const express = require('express');
const { dataSource } = require('../db/data-source');

const router = express.Router();

function buildSaleWhere(query, alias = 's') {
  const parts = ['1=1'];
  const params = [];
  if (query.from) {
    params.push(query.from);
    parts.push(`${alias}."Fecha" >= $${params.length}`);
  }
  if (query.to) {
    params.push(query.to);
    parts.push(`${alias}."Fecha" <= $${params.length}`);
  }
  return { clause: parts.join(' AND '), params };
}

function parseRange(from, to, months = 6) {
  const end = to ? new Date(to) : new Date();
  end.setHours(23, 59, 59, 999);
  let start;
  if (from) {
    start = new Date(from);
  } else {
    start = new Date(end);
    start.setDate(1);
    start.setMonth(start.getMonth() - (months - 1));
  }
  start.setHours(0, 0, 0, 0);
  return { start, end };
}

function pctChange(current, previous) {
  if (previous == null || previous === 0) return null;
  return (current - previous) / previous;
}

router.get('/kpis', async (req, res) => {
  try {
    const { from, to } = req.query;
    // Ingresos desde pagos, no requiere asientos manuales
    const payVals = []; let wherePay = '1=1';
    if (from) { payVals.push(from); wherePay += ` AND p."Fecha" >= $${payVals.length}`; }
    if (to) { payVals.push(to); wherePay += ` AND p."Fecha" <= $${payVals.length}`; }
    const payRow = await dataSource.query(`SELECT COALESCE(SUM(p."Monto"),0) AS total FROM ac."Payment" p WHERE ${wherePay}`, payVals);
    const revenue = Number(payRow[0]?.total || 0);

    // Costos de venta y gastos operativos directos
    const saleVals = []; let whereSale = '1=1';
    if (from) { saleVals.push(from); whereSale += ` AND s."Fecha" >= $${saleVals.length}`; }
    if (to) { saleVals.push(to); whereSale += ` AND s."Fecha" <= $${saleVals.length}`; }
    const cogsRow = await dataSource.query(`
      SELECT COALESCE(SUM(v."Costo"),0) AS cogs
      FROM ac."Sale" s
      JOIN ac."Vehicle" v ON v."VehicleId" = s."VehicleId"
      WHERE ${whereSale}
    `, saleVals);
    const cogs = Number(cogsRow[0]?.cogs || 0);

    const expVals = []; let whereExp = '1=1';
    if (from) { expVals.push(from); whereExp += ` AND e."Fecha" >= $${expVals.length}`; }
    if (to) { expVals.push(to); whereExp += ` AND e."Fecha" <= $${expVals.length}`; }
    const expRow = await dataSource.query(`SELECT COALESCE(SUM(e."Monto"),0) AS exp FROM ac."Expense" e WHERE ${whereExp}`, expVals);
    const expenses = Number(expRow[0]?.exp || 0);

    const grossProfit = revenue - cogs; const netIncome = grossProfit - expenses;

    // Flujo de caja = variación de (CASH+BANK) en el periodo
    const mapRow = async (key) => (await dataSource.query('SELECT "AccountId" FROM ac."SystemAccount" WHERE "Key"=$1',[key]))[0];
    const cashAcc = await mapRow('CASH');
    const bankAcc = await mapRow('BANK');
    let cashFlow = 0;
    if (cashAcc || bankAcc) {
      const ids = [cashAcc, bankAcc].filter(Boolean).map(r=>Number(r.AccountId));
      const params = []; let where = '1=1';
      if (from) { params.push(from); where += ` AND j."Fecha" >= $${params.length}`; }
      if (to) { params.push(to); where += ` AND j."Fecha" <= $${params.length}`; }
      const ph = ids.map((_,idx)=>`$${params.length + idx + 1}`).join(',');
      const sql = `SELECT COALESCE(SUM(COALESCE(l."Debit",0)),0) AS d, COALESCE(SUM(COALESCE(l."Credit",0)),0) AS c
                   FROM ac."JournalLine" l JOIN ac."JournalEntry" j ON j."JournalId"=l."JournalId"
                   WHERE ${where} AND l."AccountId" IN (${ph})`;
      const r = (await dataSource.query(sql, [...params, ...ids]))[0] || { d:0, c:0 };
      cashFlow = Number(r.d||0) - Number(r.c||0);
    }

    // Vehicles sold and avg days in inventory
    const soldVals = []; let whereSold = '1=1';
    if (from) { soldVals.push(from); whereSold += ` AND s."Fecha" >= $${soldVals.length}`; }
    if (to) { soldVals.push(to); whereSold += ` AND s."Fecha" <= $${soldVals.length}`; }
    const soldRows = await dataSource.query(`SELECT COUNT(*)::int AS cnt FROM ac."Sale" s WHERE ${whereSold}`, soldVals);
    const vehiclesSold = Number(soldRows[0]?.cnt || 0);
    const daysRows = await dataSource.query(`
      SELECT AVG(GREATEST((s."Fecha"::date - v."FechaIngreso"::date), 0)) AS avgdays
      FROM ac."Sale" s
      JOIN ac."Vehicle" v ON v."VehicleId" = s."VehicleId"
      WHERE ${whereSold}
    `, soldVals);
    const avgDaysInInventory = Number(daysRows[0]?.avgdays || 0);
    const rotationPerYear = avgDaysInInventory > 0 ? 365 / avgDaysInInventory : null;

    res.json({ revenue, cogs, grossProfit, expenses, netIncome, cashFlow, vehiclesSold, avgDaysInInventory, rotationPerYear });
  } catch (err) {
    console.error('GET /dashboard/kpis error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

module.exports = router;

// Insights y recomendaciones basadas en KPIs y tendencias
router.get('/insights', async (req, res) => {
  try {
    const { from, to } = req.query;

    // Helper para ejecutar same-period prev window
    function prevRange(f, t) {
      if (!f || !t) return { prevFrom: null, prevTo: null };
      const fd = new Date(f);
      const td = new Date(t);
      const diff = (td - fd) || 0; // ms
      const prevTo = new Date(fd.getTime() - 24*3600*1000);
      const prevFrom = new Date(prevTo.getTime() - diff);
      const iso = d => d.toISOString().slice(0,10);
      return { prevFrom: iso(prevFrom), prevTo: iso(prevTo) };
    }

    const p = prevRange(from, to);

    // Reusar lógica de KPIs aquí
    const vals = []; let i = 1; let whereSale = '1=1';
    if (from) { whereSale += ` AND s."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { whereSale += ` AND s."Fecha" <= $${i++}`; vals.push(to); }

    const payFilter = []; let wp = '1=1';
    if (from) { wp += ` AND p."Fecha" >= $${payFilter.length + 1}`; payFilter.push(from); }
    if (to) { wp += ` AND p."Fecha" <= $${payFilter.length + 1}`; payFilter.push(to); }
    const revRows = await dataSource.query(`SELECT COALESCE(SUM(p."Monto"),0) AS rev FROM ac."Payment" p WHERE ${wp}`, payFilter);
    const revenue = Number(revRows[0]?.rev || 0);
    const cogsRows = await dataSource.query(`
      SELECT COALESCE(SUM(v."Costo"),0) AS cogs
      FROM ac."Sale" s
      JOIN ac."Vehicle" v ON v."VehicleId" = s."VehicleId"
      WHERE ${whereSale}
    `, vals);
    const cogs = Number(cogsRows[0]?.cogs || 0);

    const expVals = []; let j = 1; let whereExp = '1=1';
    if (from) { whereExp += ` AND e."Fecha" >= $${j++}`; expVals.push(from); }
    if (to) { whereExp += ` AND e."Fecha" <= $${j++}`; expVals.push(to); }
    const expRows = await dataSource.query(`SELECT COALESCE(SUM(e."Monto"),0) AS exp FROM ac."Expense" e WHERE ${whereExp}`, expVals);
    const expenses = Number(expRows[0]?.exp || 0);

    const gp = revenue - cogs;
    const net = gp - expenses;
    const gmPct = revenue > 0 ? gp / revenue : 0;
    const expRatio = revenue > 0 ? expenses / revenue : (expenses > 0 ? 1 : 0);

    // Cash
    const payVals = []; let k = 1; let wherePay = '1=1';
    if (from) { wherePay += ` AND p."Fecha" >= $${k++}`; payVals.push(from); }
    if (to) { wherePay += ` AND p."Fecha" <= $${k++}`; payVals.push(to); }
    const payRows = await dataSource.query(`SELECT COALESCE(SUM(p."Monto"),0) AS total FROM ac."Payment" p WHERE ${wherePay}`, payVals);
    const cashIn = Number(payRows[0]?.total || 0);

    // KPIs prev period for trend
    let revenuePrev = null;
    let cogsPrev = null;
    let expensesPrev = null;
    if (p.prevFrom && p.prevTo) {
      const pv = [p.prevFrom, p.prevTo];
      revenuePrev = Number((await dataSource.query('SELECT COALESCE(SUM(p."Monto"),0) AS rev FROM ac."Payment" p WHERE p."Fecha" >= $1 AND p."Fecha" <= $2', pv))[0]?.rev || 0);
      cogsPrev = Number((await dataSource.query(`
        SELECT COALESCE(SUM(v."Costo"),0) AS cogs
        FROM ac."Sale" s
        JOIN ac."Vehicle" v ON v."VehicleId" = s."VehicleId"
        WHERE s."Fecha" >= $1 AND s."Fecha" <= $2
      `, pv))[0]?.cogs || 0);
      expensesPrev = Number((await dataSource.query('SELECT COALESCE(SUM(e."Monto"),0) AS exp FROM ac."Expense" e WHERE e."Fecha" >= $1 AND e."Fecha" <= $2', pv))[0]?.exp || 0);
    }
    const revGrowth = (revenuePrev != null && revenuePrev > 0) ? (revenue - revenuePrev) / revenuePrev : null;
    const gpPrev = (revenuePrev ?? 0) - (cogsPrev ?? 0);
    const netPrev = gpPrev - (expensesPrev ?? 0);

    // Inventory days/rotation
    const daysRows = await dataSource.query(`
      SELECT AVG(GREATEST((s."Fecha"::date - v."FechaIngreso"::date), 0)) AS avgdays
      FROM ac."Sale" s JOIN ac."Vehicle" v ON v."VehicleId"=s."VehicleId" WHERE ${whereSale}
    `, vals);
    const avgDays = Number(daysRows[0]?.avgdays || 0);
    const rotation = avgDays > 0 ? 365/avgDays : null;

    // Recomendaciones basadas en reglas simples
    const recs = [];
    if (revenue === 0 && cogs === 0 && expenses === 0) {
      recs.push('No hay movimiento en el período: valida que el rango de fechas sea correcto y que existan ventas/costos.');
    }
    if (gmPct < 0.15 && revenue > 0) {
      recs.push('El margen bruto es bajo (<15%): revisa precios de venta y costos de adquisición/gastos por vehículo.');
    } else if (gmPct < 0.25 && revenue > 0) {
      recs.push('El margen bruto es moderado (<25%): considera optimizar costos (proveedores, reacondicionamiento) o ajustar precios.');
    }
    if (expRatio > 0.2 && revenue > 0) {
      recs.push('Los gastos operativos superan el 20% de ingresos: identifica categorías con mayor peso y recorta/negocia.');
    }
    if (cashIn < expenses && revenue > 0) {
      recs.push('Flujo de caja negativo: acelera cobranza, reduce gasto variable y prioriza pagos críticos.');
    }
    if (avgDays && avgDays > 90) {
      recs.push(`Rotación lenta (prom. ${avgDays.toFixed(0)} días): revisa pricing, promociones y canales para mover inventario.`);
    }
    if (revGrowth != null) {
      if (revGrowth < -0.1) recs.push('Ingresos cayeron >10% vs. periodo anterior: evalúa causas (demanda, precios, oferta).');
      if (revGrowth > 0.1) recs.push('Ingresos crecieron >10%: considera reinvertir en stock de alta rotación.');
    }

    const comparatives = [
      { key: 'revenue', label: 'Ingresos', current: revenue, previous: revenuePrev, changePct: pctChange(revenue, revenuePrev) },
      { key: 'cogs', label: 'Costo de ventas', current: cogs, previous: cogsPrev, changePct: pctChange(cogs, cogsPrev) },
      { key: 'expenses', label: 'Gastos operativos', current: expenses, previous: expensesPrev, changePct: pctChange(expenses, expensesPrev) },
      { key: 'gross', label: 'Utilidad bruta', current: gp, previous: gpPrev, changePct: pctChange(gp, gpPrev) },
      { key: 'net', label: 'Utilidad neta', current: net, previous: netPrev, changePct: pctChange(net, netPrev) },
    ];

    res.json({
      inputs: { from, to, prevFrom: p.prevFrom, prevTo: p.prevTo },
      kpis: {
        revenue, cogs, grossProfit: gp, expenses, netIncome: net,
        grossMarginPct: gmPct, expenseRatio: expRatio, cashIn,
        avgDaysInInventory: avgDays, rotationPerYear: rotation,
        revenuePrev, revenueGrowthPct: revGrowth,
        cogsPrev, expensesPrev, grossProfitPrev: gpPrev, netIncomePrev: netPrev,
      },
      recommendations: recs,
      comparatives,
    });
  } catch (err) {
    console.error('GET /dashboard/insights error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// KPIs a Excel
router.get('/kpis/xlsx', async (req, res) => {
  try {
    const { from, to } = req.query;
    // Reutiliza /dashboard/kpis
    const params = {};
    if (from) params.from = from;
    if (to) params.to = to;
    // Calculamos en este endpoint (para evitar llamada HTTP interna)
    const vals = []; let i = 1; let whereSale = '1=1';
    if (from) { whereSale += ` AND s."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { whereSale += ` AND s."Fecha" <= $${i++}`; vals.push(to); }
    const payFilters = []; let wherePayX = '1=1';
    if (from) { wherePayX += ` AND p."Fecha" >= $${payFilters.length + 1}`; payFilters.push(from); }
    if (to) { wherePayX += ` AND p."Fecha" <= $${payFilters.length + 1}`; payFilters.push(to); }
    const rev = await dataSource.query(`SELECT COALESCE(SUM(p."Monto"),0) AS rev FROM ac."Payment" p WHERE ${wherePayX}`, payFilters);
    const revenue = Number(rev[0]?.rev || 0);
    const cogs = Number((await dataSource.query(`SELECT COALESCE(SUM(v."Costo"),0) AS cogs FROM ac."Sale" s JOIN ac."Vehicle" v ON v."VehicleId"=s."VehicleId" WHERE ${whereSale}`, vals))[0]?.cogs || 0);
    const expVals = []; let j = 1; let whereExp = '1=1';
    if (from) { whereExp += ` AND e."Fecha" >= $${j++}`; expVals.push(from); }
    if (to) { whereExp += ` AND e."Fecha" <= $${j++}`; expVals.push(to); }
    const expenses = Number((await dataSource.query(`SELECT COALESCE(SUM(e."Monto"),0) AS exp FROM ac."Expense" e WHERE ${whereExp}`, expVals))[0]?.exp || 0);
    const gp = revenue - cogs; const net = gp - expenses;
    const gmPct = revenue > 0 ? gp / revenue : 0;
    const expRatio = revenue > 0 ? expenses / revenue : (expenses > 0 ? 1 : 0);
    const payVals = []; let k = 1; let wherePay = '1=1';
    if (from) { wherePay += ` AND p."Fecha" >= $${k++}`; payVals.push(from); }
    if (to) { wherePay += ` AND p."Fecha" <= $${k++}`; payVals.push(to); }
    const cashIn = Number((await dataSource.query(`SELECT COALESCE(SUM(p."Monto"),0) AS total FROM ac."Payment" p WHERE ${wherePay}`, payVals))[0]?.total || 0);
    const purVals = []; let m = 1; let wherePur = '1=1';
    if (from) { wherePur += ` AND pu."Fecha" >= $${m++}`; purVals.push(from); }
    if (to) { wherePur += ` AND pu."Fecha" <= $${m++}`; purVals.push(to); }
    const purchases = Number((await dataSource.query(`SELECT COALESCE(SUM(pu."CostoTotal"),0) AS total FROM ac."Purchase" pu WHERE ${wherePur}`, purVals))[0]?.total || 0);
    const cashOut = expenses + purchases; const cashFlow = cashIn - cashOut;
    const daysRows = await dataSource.query(`SELECT AVG(GREATEST((s."Fecha"::date - v."FechaIngreso"::date), 0)) AS avgdays FROM ac."Sale" s JOIN ac."Vehicle" v ON v."VehicleId"=s."VehicleId" WHERE ${whereSale}`, vals);
    const avgDays = Number(daysRows[0]?.avgdays || 0); const rotation = avgDays > 0 ? 365/avgDays : null;

    const { workbookFromTable, sendWorkbook } = require('../services/excel.service');
    const cols = [
      { header: 'Ingreso', get: () => revenue },
      { header: 'COGS', get: () => cogs },
      { header: 'Utilidad Bruta', get: () => gp },
      { header: 'Gastos', get: () => expenses },
      { header: 'Utilidad Neta', get: () => net },
      { header: 'Margen Bruto %', get: () => gmPct },
      { header: 'Gastos/Ingresos %', get: () => expRatio },
      { header: 'Cobros', get: () => cashIn },
      { header: 'Pagos+Compras', get: () => cashOut },
      { header: 'Flujo de Caja', get: () => cashFlow },
      { header: 'Días Inventario', get: () => avgDays },
      { header: 'Rotación/año', get: () => rotation },
    ];
    const wb = workbookFromTable('KPIs', cols, [{}]);
    sendWorkbook(res, wb, 'dashboard-kpis.xlsx');
  } catch (err) {
    console.error('GET /dashboard/kpis/xlsx error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/trends', async (req, res) => {
  try {
    const months = Math.max(parseInt(req.query.months, 10) || 6, 1);
    const { start, end } = parseRange(req.query.from, req.query.to, months);
    const params = [start.toISOString(), end.toISOString()];
    const trendRows = await dataSource.query(`
      SELECT date_trunc('month', j."Fecha")::date AS month,
             SUM(CASE WHEN a."Type"='REVENUE' THEN COALESCE(l."Credit",0) - COALESCE(l."Debit",0) ELSE 0 END) AS revenue,
             SUM(CASE WHEN a."Type"='COGS' THEN COALESCE(l."Debit",0) - COALESCE(l."Credit",0) ELSE 0 END) AS cogs,
             SUM(CASE WHEN a."Type"='EXPENSE' THEN COALESCE(l."Debit",0) - COALESCE(l."Credit",0) ELSE 0 END) AS expenses
      FROM ac."JournalLine" l
      JOIN ac."JournalEntry" j ON j."JournalId" = l."JournalId"
      JOIN ac."Account" a ON a."AccountId" = l."AccountId"
      WHERE j."Fecha" >= $1 AND j."Fecha" <= $2
      GROUP BY 1
      ORDER BY 1
    `, params);

    const payRows = await dataSource.query(`
      SELECT date_trunc('month', p."Fecha")::date AS month,
             COALESCE(SUM(p."Monto"),0) AS revenue
      FROM ac."Payment" p
      WHERE p."Fecha" >= $1 AND p."Fecha" <= $2
      GROUP BY 1
    `, params);

    const payMap = new Map();
    payRows.forEach((row) => {
      const key = new Date(row.month).toISOString().slice(0, 7);
      payMap.set(key, Number(row.revenue || 0));
    });

    const saleRows = await dataSource.query(`
      SELECT date_trunc('month', s."Fecha")::date AS month,
             COUNT(*)::int AS sales
      FROM ac."Sale" s
      WHERE s."Fecha" >= $1 AND s."Fecha" <= $2
      GROUP BY 1
    `, params);

    const saleMap = new Map();
    saleRows.forEach((row) => {
      const key = new Date(row.month).toISOString().slice(0, 7);
      saleMap.set(key, Number(row.sales || 0));
    });

    const rows = trendRows.map((row) => {
      const d = new Date(row.month);
      const key = d.toISOString().slice(0, 7);
      const revenue = payMap.has(key) ? payMap.get(key) : Number(row.revenue || 0);
      const cogs = Number(row.cogs || 0);
      const expenses = Number(row.expenses || 0);
      const netIncome = revenue - cogs - expenses;
      return {
        month: d.toISOString().slice(0, 10),
        label: key,
        revenue,
        expenses,
        cogs,
        netIncome,
        sales: saleMap.get(key) || 0,
      };
    });

    res.json({
      from: start.toISOString().slice(0, 10),
      to: end.toISOString().slice(0, 10),
      rows,
    });
  } catch (err) {
    console.error('GET /dashboard/trends error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/segments', async (req, res) => {
  try {
    const { clause, params } = buildSaleWhere(req.query);
    const typeRows = await dataSource.query(`
      SELECT st."Name" AS name, st."TypeId" AS id,
             COUNT(*)::int AS count,
             COALESCE(SUM(s."Precio"),0) AS total
      FROM ac."Sale" s
      JOIN ac."SaleType" st ON st."TypeId" = s."TypeId"
      WHERE ${clause}
      GROUP BY st."TypeId", st."Name"
      ORDER BY total DESC
    `, params);
    const sellerRows = await dataSource.query(`
      SELECT COALESCE(u."Username",'Sin asignar') AS name,
             s."VendedorId" AS id,
             COUNT(*)::int AS count,
             COALESCE(SUM(s."Precio"),0) AS total
      FROM ac."Sale" s
      LEFT JOIN ac."User" u ON u."UserId" = s."VendedorId"
      WHERE ${clause}
      GROUP BY s."VendedorId", u."Username"
      ORDER BY total DESC
    `, params);
    res.json({ saleTypes: typeRows, sellers: sellerRows });
  } catch (err) {
    console.error('GET /dashboard/segments error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

router.get('/inventory-status', async (req, res) => {
  try {
    const parts = ['1=1'];
    const vals = [];
    if (req.query.from) {
      vals.push(req.query.from);
      parts.push(`v."FechaIngreso" >= $${vals.length}`);
    }
    if (req.query.to) {
      vals.push(req.query.to);
      parts.push(`v."FechaIngreso" <= $${vals.length}`);
    }
    const rows = await dataSource.query(`
      SELECT vs."Name" AS name,
             COUNT(*)::int AS count
      FROM ac."Vehicle" v
      JOIN ac."VehicleStatus" vs ON vs."StatusId" = v."StatusId"
      WHERE ${parts.join(' AND ')}
      GROUP BY vs."Name"
      ORDER BY vs."Name"
    `, vals);
    res.json({ items: rows });
  } catch (err) {
    console.error('GET /dashboard/inventory-status error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});
