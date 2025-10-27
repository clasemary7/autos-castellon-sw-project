const express = require('express');
const { dataSource } = require('../db/data-source');

const router = express.Router();

router.get('/kpis', async (req, res) => {
  try {
    const { from, to } = req.query;
    const vals = [];
    let i = 1;
    let whereSale = '1=1';
    if (from) { whereSale += ` AND s."Fecha" >= $${i++}`; vals.push(from); }
    if (to) { whereSale += ` AND s."Fecha" <= $${i++}`; vals.push(to); }

    const revenueRows = await dataSource.query(`SELECT COALESCE(SUM(s."Precio"),0) AS rev FROM ac."Sale" s WHERE ${whereSale}`, vals);
    const revenue = Number(revenueRows[0]?.rev || 0);

    const cogsRows = await dataSource.query(`
      SELECT COALESCE(SUM(v."Costo"),0) AS cogs
      FROM ac."Sale" s
      JOIN ac."Vehicle" v ON v."VehicleId" = s."VehicleId"
      WHERE ${whereSale}
    `, vals);
    const cogs = Number(cogsRows[0]?.cogs || 0);

    // Expenses in period
    const expVals = [];
    let j = 1; let whereExp = '1=1';
    if (from) { whereExp += ` AND e."Fecha" >= $${j++}`; expVals.push(from); }
    if (to) { whereExp += ` AND e."Fecha" <= $${j++}`; expVals.push(to); }
    const expRows = await dataSource.query(`SELECT COALESCE(SUM(e."Monto"),0) AS exp FROM ac."Expense" e WHERE ${whereExp}`, expVals);
    const expenses = Number(expRows[0]?.exp || 0);

    const grossProfit = revenue - cogs;
    const netIncome = grossProfit - expenses;

    // Cash flow: In = payments; Out = expenses + purchases
    const payVals = []; let k = 1; let wherePay = '1=1';
    if (from) { wherePay += ` AND p."Fecha" >= $${k++}`; payVals.push(from); }
    if (to) { wherePay += ` AND p."Fecha" <= $${k++}`; payVals.push(to); }
    const payRows = await dataSource.query(`SELECT COALESCE(SUM(p."Monto"),0) AS total FROM ac."Payment" p WHERE ${wherePay}`, payVals);
    const cashIn = Number(payRows[0]?.total || 0);

    const purVals = []; let m = 1; let wherePur = '1=1';
    if (from) { wherePur += ` AND pu."Fecha" >= $${m++}`; purVals.push(from); }
    if (to) { wherePur += ` AND pu."Fecha" <= $${m++}`; purVals.push(to); }
    const purRows = await dataSource.query(`SELECT COALESCE(SUM(pu."CostoTotal"),0) AS total FROM ac."Purchase" pu WHERE ${wherePur}`, purVals);
    const purchases = Number(purRows[0]?.total || 0);
    const cashOut = expenses + purchases;
    const cashFlow = cashIn - cashOut;

    // Vehicles sold and avg days in inventory
    const soldRows = await dataSource.query(`SELECT COUNT(*)::int AS cnt FROM ac."Sale" s WHERE ${whereSale}`, vals);
    const vehiclesSold = Number(soldRows[0]?.cnt || 0);
    const daysRows = await dataSource.query(`
      SELECT AVG(EXTRACT(DAY FROM (s."Fecha"::timestamp - v."FechaIngreso"::timestamp))) AS avgdays
      FROM ac."Sale" s
      JOIN ac."Vehicle" v ON v."VehicleId" = s."VehicleId"
      WHERE ${whereSale}
    `, vals);
    const avgDaysInInventory = Number(daysRows[0]?.avgdays || 0);
    const rotationPerYear = avgDaysInInventory > 0 ? 365 / avgDaysInInventory : null;

    res.json({ revenue, cogs, grossProfit, expenses, netIncome, cashIn, cashOut, cashFlow, vehiclesSold, avgDaysInInventory, rotationPerYear });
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

    const revRows = await dataSource.query(`SELECT COALESCE(SUM(s."Precio"),0) AS rev FROM ac."Sale" s WHERE ${whereSale}`, vals);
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
    if (p.prevFrom && p.prevTo) {
      const pv = [p.prevFrom, p.prevTo];
      revenuePrev = Number((await dataSource.query('SELECT COALESCE(SUM(s."Precio"),0) AS rev FROM ac."Sale" s WHERE s."Fecha" >= $1 AND s."Fecha" <= $2', pv))[0]?.rev || 0);
    }
    const revGrowth = (revenuePrev != null && revenuePrev > 0) ? (revenue - revenuePrev) / revenuePrev : null;

    // Inventory days/rotation
    const daysRows = await dataSource.query(`
      SELECT AVG(EXTRACT(DAY FROM (s."Fecha"::timestamp - v."FechaIngreso"::timestamp))) AS avgdays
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

    res.json({
      inputs: { from, to, prevFrom: p.prevFrom, prevTo: p.prevTo },
      kpis: {
        revenue, cogs, grossProfit: gp, expenses, netIncome: net,
        grossMarginPct: gmPct, expenseRatio: expRatio, cashIn,
        avgDaysInInventory: avgDays, rotationPerYear: rotation,
        revenuePrev, revenueGrowthPct: revGrowth,
      },
      recommendations: recs,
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
    const rev = await dataSource.query(`SELECT COALESCE(SUM(s."Precio"),0) AS rev FROM ac."Sale" s WHERE ${whereSale}`, vals);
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
    const daysRows = await dataSource.query(`SELECT AVG(EXTRACT(DAY FROM (s."Fecha"::timestamp - v."FechaIngreso"::timestamp))) AS avgdays FROM ac."Sale" s JOIN ac."Vehicle" v ON v."VehicleId"=s."VehicleId" WHERE ${whereSale}`, vals);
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
