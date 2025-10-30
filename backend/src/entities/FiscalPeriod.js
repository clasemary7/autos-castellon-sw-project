const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'FiscalPeriod',
  tableName: 'FiscalPeriod',
  schema: 'ac',
  columns: {
    PeriodId: { type: Number, primary: true, generated: true },
    Year: { type: Number },
    Month: { type: Number },
    Closed: { type: Boolean, default: false },
  },
});

