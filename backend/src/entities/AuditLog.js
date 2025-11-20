const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'AuditLog',
  tableName: 'AuditLog',
  schema: 'ac',
  columns: {
    AuditLogId: { type: 'bigint', primary: true, generated: 'increment' },
    UserId: { type: 'uuid', nullable: true },
    Action: { type: String },
    Entity: { type: String },
    EntityId: { type: String, nullable: true },
    DataBefore: { type: 'jsonb', nullable: true },
    DataAfter: { type: 'jsonb', nullable: true },
    Ip: { type: String, nullable: true },
    CreatedAt: { type: 'timestamptz', default: () => 'now()' },
  },
});

