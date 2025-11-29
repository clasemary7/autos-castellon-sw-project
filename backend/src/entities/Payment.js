const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'Payment',
  tableName: 'Payment',
  schema: 'ac',
  columns: {
    PaymentId: { type: 'uuid', primary: true, generated: 'uuid' },
    SaleId: { type: 'uuid' },
    Fecha: { type: 'timestamptz' },
    Monto: { type: 'numeric', precision: 18, scale: 2 },
    MethodId: { type: Number },
    NumeroRecibo: { type: String, nullable: true },
    Nota: { type: String, nullable: true },
  },
});
