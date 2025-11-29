const express = require('express');
const { requireRole } = require('../middleware/auth');
const { createSale, getSale, listSales, addPayment, getSaleBalance } = require('../services/sale.service');
const { dataSource } = require('../db/data-source');
const { invoicePDF } = require('../services/pdf.service');
const { logAction } = require('../services/audit.service');

const router = express.Router();

// Crear venta (Dueño o Vendedor)
router.post('/', requireRole('Dueño', 'Vendedor'), async (req, res) => {
  try {
    const s = await createSale(req.body);
    await logAction({ userId: req.user?.id, action: 'CREATE', entity: 'Sale', entityId: s.SaleId, dataAfter: s, ip: req.ip });
    res.status(201).json(s);
  } catch (err) {
    console.error('POST /sales error:', err);
    res.status(err.status || 400).json({ message: err.message || 'Datos inválidos' });
  }
});

// Listar ventas
router.get('/', async (req, res) => {
  try {
    const items = await listSales({ vehicleId: req.query.vehicleId });
    res.json(items);
  } catch (err) {
    console.error('GET /sales error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Detalle venta
router.get('/:id', async (req, res) => {
  try {
    const s = await getSale(req.params.id);
    if (!s) return res.status(404).json({ message: 'No encontrado' });
    res.json(s);
  } catch (err) {
    console.error('GET /sales/:id error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Balance de venta
router.get('/:id/balance', async (req, res) => {
  try {
    const b = await getSaleBalance(req.params.id);
    res.json(b);
  } catch (err) {
    console.error('GET /sales/:id/balance error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Error interno' });
  }
});

// Registrar pago de venta (Dueño o Contador)
router.post('/:id/payments', requireRole('Dueño', 'Contador'), async (req, res) => {
  try {
    const b = await addPayment(req.params.id, req.body);
    await logAction({
      userId: req.user?.id,
      action: 'SALE_PAYMENT',
      entity: 'Sale',
      entityId: req.params.id,
      dataAfter: { balance: b, payment: req.body },
      ip: req.ip,
    });
    res.status(201).json(b);
  } catch (err) {
    console.error('POST /sales/:id/payments error:', err);
    res.status(err.status || 400).json({ message: err.message || 'Datos inválidos' });
  }
});

// Listado de pagos con método
router.get('/:id/payments', async (req, res) => {
  try {
    const rows = await dataSource.query(
      `SELECT p.*, m."Name" AS "methodName"
       FROM ac."Payment" p
       LEFT JOIN ac."PaymentMethod" m ON m."MethodId" = p."MethodId"
       WHERE p."SaleId" = $1
       ORDER BY p."Fecha" ASC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (err) {
    console.error('GET /sales/:id/payments error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

// Factura/Recibo PDF
router.get('/:id/invoice.pdf', async (req, res) => {
  try {
    const id = req.params.id;
    const sale = await getSale(id);
    if (!sale) return res.status(404).json({ message: 'No encontrado' });
    const [veh] = await dataSource.query('SELECT * FROM ac."Vehicle" WHERE "VehicleId"=$1', [sale.VehicleId]);
    const client = sale.ClientId ? (await dataSource.query('SELECT * FROM ac."Client" WHERE "ClientId"=$1', [sale.ClientId]))[0] : null;
    const payments = await dataSource.query('SELECT p.*, m."Name" AS "methodName" FROM ac."Payment" p LEFT JOIN ac."PaymentMethod" m ON m."MethodId"=p."MethodId" WHERE p."SaleId"=$1 ORDER BY p."Fecha" ASC', [id]);
    const saleType = (await dataSource.query('SELECT "Name" FROM ac."SaleType" WHERE "TypeId"=$1', [sale.TypeId]))[0];
    const total = (await dataSource.query('SELECT COALESCE(SUM("Monto"),0) AS total FROM ac."Payment" WHERE "SaleId"=$1', [id]))[0];
    const totalPagos = total ? Number(total.total) : 0;
    const saldo = Number(sale.Precio) - totalPagos;
    invoicePDF(res, { sale, vehicle: veh, client, payments, totalPagos, saldo, saleTypeName: saleType?.Name });
  } catch (err) {
    console.error('GET /sales/:id/invoice.pdf error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

module.exports = router;
