const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'PurchasePayment',
  tableName: 'PurchasePayment',
  schema: 'ac',
  columns: {
    PaymentId: { type: 'uuid', primary: true, generated: 'uuid' },
    PurchaseId: { type: 'uuid' },
    Fecha: { type: 'timestamptz' },
    Monto: { type: 'numeric', precision: 18, scale: 2 },
    Method: { type: String },
    Nota: { type: String, nullable: true },
    NumeroRecibo: { type: String },
  },
});
