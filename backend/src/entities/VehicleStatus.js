const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'VehicleStatus',
  tableName: 'VehicleStatus',
  schema: 'ac',
  columns: {
    StatusId: { type: Number, primary: true, generated: true },
    Name: { type: String, unique: true },
  },
});

