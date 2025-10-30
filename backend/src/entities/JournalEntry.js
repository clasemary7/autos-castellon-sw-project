const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'JournalEntry',
  tableName: 'JournalEntry',
  schema: 'ac',
  columns: {
    JournalId: { type: 'bigint', primary: true, generated: 'increment' },
    Fecha: { type: 'timestamptz' },
    Concepto: { type: String },
    RefType: { type: String, nullable: true },
    RefId: { type: 'uuid', nullable: true },
    CreatedAt: { type: 'timestamptz' },
  },
});

