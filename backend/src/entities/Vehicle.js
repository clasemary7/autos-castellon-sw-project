const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'Vehicle',
  tableName: 'Vehicle',
  schema: 'ac',
  columns: {
    VehicleId: { type: 'uuid', primary: true, generated: 'uuid' },
    VIN: { type: String, nullable: true },
    Placa: { type: String, nullable: true },
    Marca: { type: String },
    Modelo: { type: String },
    Anio: { type: Number, name: 'A\u00F1o' },
    Color: { type: String, nullable: true },
    Costo: { type: 'numeric', precision: 18, scale: 2, default: 0 },
    PrecioVenta: { type: 'numeric', precision: 18, scale: 2, nullable: true },
    Impuestos: { type: 'numeric', precision: 18, scale: 2, default: 0 },
    NumeroChasis: { type: String, nullable: true, length: 60 },
    NumeroMotor: { type: String, nullable: true, length: 60 },
    StatusId: { type: Number },
    FechaIngreso: { type: 'date' },
  },
});

