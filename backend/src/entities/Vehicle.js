const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'Vehicle',
  tableName: 'Vehicle',
  schema: 'ac',
  columns: {
    VehicleId: { type: 'uniqueidentifier', primary: true, generated: 'uuid' },
    VIN: { type: String, nullable: true },
    Placa: { type: String, nullable: true },
    Marca: { type: String },
    Modelo: { type: String },
    Anio: { type: Number },
    Color: { type: String, nullable: true },
    Costo: { type: 'decimal', precision: 18, scale: 2, default: 0 },
    PrecioVenta: { type: 'decimal', precision: 18, scale: 2, nullable: true },
    Impuestos: { type: 'decimal', precision: 18, scale: 2, default: 0 },
    StatusId: { type: Number },
    FechaIngreso: { type: 'date' },
  },
});

