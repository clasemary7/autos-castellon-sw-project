const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'JournalLine',
  tableName: 'JournalLine',
  schema: 'ac',
  columns: {
    LineId: { type: 'bigint', primary: true, generated: 'increment' },
    JournalId: { type: 'bigint' },
    AccountId: { type: Number },
    Debit: { type: 'numeric', precision: 18, scale: 2 },
    Credit: { type: 'numeric', precision: 18, scale: 2 },
    VehicleId: { type: 'uuid', nullable: true },
    ClientId: { type: 'uuid', nullable: true },
    Nota: { type: String, nullable: true },
  },
});

