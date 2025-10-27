const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'Sale',
  tableName: 'Sale',
  schema: 'ac',
  columns: {
    SaleId: { type: 'uuid', primary: true, generated: 'uuid' },
    VehicleId: { type: 'uuid' },
    Fecha: { type: 'timestamptz' },
    Precio: { type: 'numeric', precision: 18, scale: 2 },
    TypeId: { type: Number },
    ClientId: { type: 'uuid', nullable: true },
    VendedorId: { type: 'uuid', nullable: true },
    Observaciones: { type: String, nullable: true },
  },
});

