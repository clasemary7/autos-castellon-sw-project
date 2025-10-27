const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'Expense',
  tableName: 'Expense',
  schema: 'ac',
  columns: {
    ExpenseId: { type: 'uuid', primary: true, generated: 'uuid' },
    VehicleId: { type: 'uuid', nullable: true },
    Fecha: { type: 'date' },
    Monto: { type: 'numeric', precision: 18, scale: 2 },
    CategoryId: { type: Number },
    Nota: { type: String, nullable: true },
  },
});

