const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'Account',
  tableName: 'Account',
  schema: 'ac',
  columns: {
    AccountId: { type: Number, primary: true, generated: true },
    Code: { type: String },
    Name: { type: String },
    Type: { type: String },
    Level: { type: String, nullable: false, default: 'DETALLE' },
    ParentId: { type: Number, nullable: true },
    IsActive: { type: Boolean, default: true },
  },
});

