const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'Client',
  tableName: 'Client',
  schema: 'ac',
  columns: {
    ClientId: { type: 'uuid', primary: true, generated: 'uuid' },
    Name: { type: String },
    DocId: { type: String, nullable: true },
    Phone: { type: String, nullable: true },
    Email: { type: String, nullable: true },
    Address: { type: String, nullable: true },
    City: { type: String, nullable: true },
    CreatedAt: { type: 'timestamptz', nullable: false, default: () => 'now()' },
  },
});
