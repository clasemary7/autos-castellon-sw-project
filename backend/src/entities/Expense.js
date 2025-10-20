const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'Expense',
  tableName: 'Expense',
  schema: 'ac',
  columns: {
    ExpenseId: { type: 'uniqueidentifier', primary: true, generated: 'uuid' },
    VehicleId: { type: 'uniqueidentifier', nullable: true },
    Fecha: { type: 'date' },
    Monto: { type: 'decimal', precision: 18, scale: 2 },
    CategoryId: { type: Number },
    Nota: { type: String, nullable: true },
  },
});

