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
    SupportDocNumber: { type: String, nullable: true },
    SupportDocDescription: { type: String, nullable: true },
    CreatedAt: { type: 'timestamptz' },
  },
});

