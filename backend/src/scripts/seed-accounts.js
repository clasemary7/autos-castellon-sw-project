require('dotenv').config();
const { dataSource } = require('../db/data-source');

async function main() {
  await dataSource.initialize();
  const repo = dataSource.getRepository('Account');
  const sysRepo = dataSource.getRepository('SystemAccount');

  const accounts = [
    { Code: '1000', Name: 'Caja', Type: 'ASSET' },
    { Code: '1010', Name: 'Bancos', Type: 'ASSET' },
    { Code: '1100', Name: 'Cuentas por Cobrar', Type: 'ASSET' },
    { Code: '1200', Name: 'Efectivo restringido', Type: 'ASSET' },
    { Code: '1300', Name: 'Anticipos a Proveedores', Type: 'ASSET' },
    { Code: '1400', Name: 'Inventario Vehículos', Type: 'ASSET' },
    { Code: '2000', Name: 'Cuentas por Pagar', Type: 'LIABILITY' },
    { Code: '2100', Name: 'Impuestos por Pagar', Type: 'LIABILITY' },
    { Code: '2200', Name: 'Servicios por Pagar', Type: 'LIABILITY' },
    { Code: '3000', Name: 'Patrimonio', Type: 'EQUITY' },
    { Code: '3100', Name: 'Capital Social', Type: 'EQUITY' },
    { Code: '3200', Name: 'Utilidades Retenidas', Type: 'EQUITY' },
    { Code: '4000', Name: 'Ingresos por Venta', Type: 'REVENUE' },
    { Code: '4100', Name: 'Ingresos Financieros', Type: 'REVENUE' },
    { Code: '4200', Name: 'Otros Ingresos', Type: 'REVENUE' },
    { Code: '5000', Name: 'Costo de Ventas', Type: 'COGS' },
    { Code: '5100', Name: 'Gastos Operativos', Type: 'EXPENSE' },
    { Code: '5200', Name: 'Gastos Administrativos', Type: 'EXPENSE' },
    { Code: '5300', Name: 'Gastos de Ventas', Type: 'EXPENSE' },
    { Code: '5400', Name: 'Impuestos', Type: 'EXPENSE' },
  ];

  for (const acc of accounts) {
    let row = await repo.findOne({ where: { Code: acc.Code } });
    if (!row) {
      row = repo.create({ ...acc, IsActive: true });
      await repo.save(row);
    }
  }

  async function map(key, code) {
    const acc = await repo.findOne({ where: { Code: code } });
    if (!acc) return;
    const existing = await sysRepo.findOne({ where: { Key: key } });
    if (!existing) await sysRepo.insert({ Key: key, AccountId: acc.AccountId });
  }

  await map('CASH', '1000');
  await map('BANK', '1010');
  await map('AR', '1100');
  await map('AP', '2000');
  await map('INVENTORY', '1400');
  await map('REVENUE', '4000');
  await map('COGS', '5000');

  try {
    const categoryMap = [
      { name: 'TRÁMITES', code: '5100' },
      { name: 'MANTENIMIENTO', code: '5200' },
      { name: 'REPARACIÓN', code: '5200' },
      { name: 'LAVADO', code: '5300' },
      { name: 'OTROS', code: '5300' },
    ];
    for (const c of categoryMap) {
      const acc = await repo.findOne({ where: { Code: c.code } });
      if (!acc) continue;
      await dataSource.query(
        'UPDATE ac."ExpenseCategory" SET "AccountId"=$1 WHERE "Name"=$2 AND ("AccountId" IS NULL OR "AccountId"<>$1)',
        [acc.AccountId, c.name]
      );
    }
  } catch (err) {
    console.warn('ExpenseCategory mapping skipped:', err.message);
  }

  console.log('Accounts seeded.');
  await dataSource.destroy();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

