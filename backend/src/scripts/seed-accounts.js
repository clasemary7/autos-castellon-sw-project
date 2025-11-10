require('dotenv').config();
const { dataSource } = require('../db/data-source');

async function main(){
  await dataSource.initialize();
  const repo = dataSource.getRepository('Account');
  const sysRepo = dataSource.getRepository('SystemAccount');

  const need = [
    { Code:'1000', Name:'Caja', Type:'ASSET' },
    { Code:'1010', Name:'Bancos', Type:'ASSET' },
    { Code:'1100', Name:'Cuentas por Cobrar', Type:'ASSET' },
    { Code:'1400', Name:'Inventario Vehículos', Type:'ASSET' },
    { Code:'2000', Name:'Cuentas por Pagar', Type:'LIABILITY' },
    { Code:'3000', Name:'Patrimonio', Type:'EQUITY' },
    { Code:'4000', Name:'Ingresos por Venta', Type:'REVENUE' },
    { Code:'5000', Name:'Costo de Ventas', Type:'COGS' },
  ];
  for(const a of need){
    let row = await repo.findOne({ where: { Code: a.Code } });
    if(!row){ row = repo.create({ ...a, IsActive: true }); await repo.save(row); }
  }

  async function map(key, code){
    const acc = await repo.findOne({ where: { Code: code } });
    if(!acc) return;
    const existing = await sysRepo.findOne({ where: { Key: key } });
    if(!existing){ await sysRepo.insert({ Key: key, AccountId: acc.AccountId }); }
  }
  await map('CASH','1000');
  await map('BANK','1010');
  await map('AR','1100');
  await map('AP','2000');
  await map('INVENTORY','1400');
  await map('REVENUE','4000');
  await map('COGS','5000');

  console.log('Accounts seeded.');
  await dataSource.destroy();
}

main().catch(e=>{ console.error(e); process.exit(1); });
