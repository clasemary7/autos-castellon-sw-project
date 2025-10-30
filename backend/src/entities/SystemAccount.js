const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'SystemAccount',
  tableName: 'SystemAccount',
  schema: 'ac',
  columns: {
    Key: { type: String, primary: true },
    AccountId: { type: Number },
  },
});

