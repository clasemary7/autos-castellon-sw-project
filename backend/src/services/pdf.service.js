const PDFDocument = require('pdfkit');

function drawHeader(doc, title) {
  doc.fontSize(18).text('Autos Castellón', { align: 'left' });
  doc.moveDown(0.2);
  doc.fontSize(10).text('Sistema de Gestión', { align: 'left' });
  doc.moveDown();
  doc.fontSize(14).text(title, { align: 'center' });
  doc.moveDown();
}

function currency(n) {
  const v = Number(n || 0);
  return v.toLocaleString('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(d) {
  if (!d) return '';
  try {
    if (d instanceof Date) return d.toISOString().slice(0, 10);
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toISOString().slice(0, 10);
  } catch (_) {
    return '';
  }
}

function finalize(res, doc, filename) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  doc.pipe(res);
  doc.end();
}

function invoicePDF(res, data) {
  const doc = new PDFDocument({ margin: 40 });
  drawHeader(doc, 'Factura / Recibo de Venta');

  const { sale, vehicle, client, payments, totalPagos, saldo } = data;

  doc.fontSize(11);
  doc.text(`Fecha: ${formatDate(sale.Fecha)}`);
  doc.text(`Venta ID: ${sale.SaleId}`);
  doc.text(`Tipo: ${data.saleTypeName || ''}`);
  doc.moveDown();

  doc.text('Cliente:', { underline: true });
  doc.text(client?.Name || 'Consumidor Final');
  if (client?.DocId) doc.text(`Documento: ${client.DocId}`);
  if (client?.Phone) doc.text(`Tel: ${client.Phone}`);
  doc.moveDown();

  doc.text('Vehículo:', { underline: true });
  doc.text(`${vehicle?.Marca || ''} ${vehicle?.Modelo || ''}`);
  if (vehicle?.Placa) doc.text(`Placa: ${vehicle.Placa}`);
  if (vehicle?.VIN) doc.text(`VIN: ${vehicle.VIN}`);
  doc.moveDown();

  doc.text('Importes:', { underline: true });
  doc.text(`Precio: C$ ${currency(sale.Precio)}`);
  doc.text(`Pagos:  C$ ${currency(totalPagos)}`);
  doc.text(`Saldo:  C$ ${currency(saldo)}`);
  doc.moveDown();

  if (payments && payments.length) {
    doc.text('Detalle de Pagos:', { underline: true });
    payments.forEach(p => {
      doc.text(`- ${formatDate(p.Fecha)}  C$ ${currency(p.Monto)}  (${p.methodName || ''}) ${p.Nota ? ' - ' + p.Nota : ''}`);
    });
  }

  finalize(res, doc, `factura-${sale.SaleId}.pdf`);
}

function listPDF(res, title, columns, rows) {
  const doc = new PDFDocument({ margin: 36, size: 'A4' });
  drawHeader(doc, title);

  doc.fontSize(10);
  const startX = 40;
  let y = doc.y;
  const colWidths = columns.map(c => c.width || 100);
  const totalWidth = colWidths.reduce((a, b) => a + b, 0);
  const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const scale = Math.min(1, pageWidth / totalWidth);
  const scaled = colWidths.map(w => w * scale);

  function drawRow(vals, isHeader = false) {
    const rowTop = y;
    let maxHeight = 0;
    let x = startX;
    vals.forEach((v, i) => {
      const txt = String(v == null ? '' : v);
      const cellWidth = scaled[i];
      // measure height first
      const h = doc.heightOfString(txt, { width: cellWidth });
      if (h > maxHeight) maxHeight = h;
      // draw cell at fixed rowTop so all columns align
      if (isHeader) doc.font('Helvetica-Bold'); else doc.font('Helvetica');
      doc.text(txt, x, rowTop, { width: cellWidth });
      x += cellWidth + 6;
    });
    y = rowTop + maxHeight + 6;
    if (y > doc.page.height - 80) { doc.addPage(); y = doc.y; }
  }

  drawRow(columns.map(c => c.header), true);
  rows.forEach(r => drawRow(columns.map(c => c.get(r))));

  finalize(res, doc, `${title.replace(/\s+/g, '_')}.pdf`);
}

module.exports = { invoicePDF, listPDF, currency, formatDate };
