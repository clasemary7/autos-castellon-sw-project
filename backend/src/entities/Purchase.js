const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'Purchase',
  tableName: 'Purchase',
  schema: 'ac',
  columns: {
    PurchaseId: { type: 'uuid', primary: true, generated: 'uuid' },
    VehicleId: { type: 'uuid' },
    Fecha: { type: 'date' },
    Proveedor: { type: String, nullable: true },
    CostoTotal: { type: 'numeric', precision: 18, scale: 2 },
    Notas: { type: String, nullable: true },
    NumeroRecibo: { type: String, nullable: true },
  },
});

