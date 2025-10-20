const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'User',
  tableName: 'User',
  schema: 'ac',
  columns: {
    UserId: { type: 'uniqueidentifier', primary: true, generated: 'uuid' },
    Username: { type: String, unique: true },
    PasswordHash: { type: String },
    IsActive: { type: Boolean, default: true },
    CreatedAt: { type: 'datetime2', nullable: false },
  },
  relations: {
    role: {
      type: 'many-to-one',
      target: 'Role',
      joinColumn: { name: 'RoleId' },
      eager: true,
    },
  },
});

