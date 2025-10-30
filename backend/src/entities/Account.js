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
    ParentId: { type: Number, nullable: true },
    IsActive: { type: Boolean, default: true },
  },
});

