const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'Role',
  tableName: 'Role',
  schema: 'ac',
  columns: {
    RoleId: { type: Number, primary: true, generated: true },
    Name: { type: String, unique: true },
  },
  relations: {
    users: {
      type: 'one-to-many',
      target: 'User',
      inverseSide: 'role',
    },
  },
});

