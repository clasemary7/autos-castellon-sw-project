require('dotenv').config();
const { dataSource } = require('../db/data-source');
const { getSystemAccount, postPaymentJournal, postJournal } = require('../services/accounting.service');

async function ensureSystemAccount(key, code, name, type = 'ASSET') {
  const accountRepo = dataSource.getRepository('Account');
  const sysRepo = dataSource.getRepository('SystemAccount');
  let acc = await accountRepo.findOne({ where: { Code: code } });
  if (!acc) {
    acc = accountRepo.create({ Code: code, Name: name, Type: type, IsActive: true });
    acc = await accountRepo.save(acc);
  }
  const existing = await sysRepo.findOne({ where: { Key: key } });
  if (!existing) {
    await sysRepo.insert({ Key: key, AccountId: acc.AccountId });
  }
  return acc.AccountId;
}

async function ensureFiscalPeriodsForDates(dates) {
  const periodRepo = dataSource.getRepository('FiscalPeriod');
  const unique = new Set();
  dates.forEach((dStr) => {
    const d = new Date(dStr);
    if (Number.isNaN(d.getTime())) return;
    unique.add(`${d.getUTCFullYear()}-${d.getUTCMonth() + 1}`);
  });
  for (const key of unique) {
    const [year, month] = key.split('-').map((n) => Number(n));
    if (!year || !month) continue;
    let period = await periodRepo.findOne({ where: { Year: year, Month: month } });
    if (!period) {
      period = periodRepo.create({ Year: year, Month: month, Closed: false });
      await periodRepo.save(period);
    }
  }
}

async function main() {
  await dataSource.initialize();

  // Asegura cuentas base necesarias para el asiento de pagos
  await ensureSystemAccount('AR', '1100', 'Cuentas por Cobrar', 'ASSET');
  await ensureSystemAccount('CASH', '1000', 'Efectivo', 'ASSET');

  const pending = await dataSource.query(`
    SELECT p.*
    FROM ac."Payment" p
    LEFT JOIN ac."JournalEntry" j
      ON j."RefType" = 'PAYMENT' AND j."RefId" = p."PaymentId"
    WHERE j."JournalId" IS NULL
  `);

  if (!pending.length) {
    console.log('No hay pagos pendientes de asiento.');
  } else {
    // Garantiza periodos fiscales para las fechas de los pagos
    await ensureFiscalPeriodsForDates(pending.map((p) => p.Fecha));
  }

  let created = 0;
  for (const p of pending) {
    try {
      const sale = (await dataSource.query('SELECT * FROM ac."Sale" WHERE "SaleId"=$1', [p.SaleId]))[0];
      if (!sale) {
        console.warn(`Pago ${p.PaymentId} omitido: venta no encontrada`);
        continue;
      }
      const pm = (await dataSource.query('SELECT "AccountId" FROM ac."PaymentMethod" WHERE "MethodId"=$1', [p.MethodId]))[0];
      let methodAccountId = pm?.AccountId;
      if (!methodAccountId) {
        methodAccountId = await getSystemAccount('CASH');
      }
      await postPaymentJournal({ payment: p, sale, methodAccountId });
      created += 1;
    } catch (err) {
      console.error(`Error creando asiento para pago ${p.PaymentId}:`, err.message);
    }
  }

  // Backfill para pagos de compras
  const pendingPurchase = await dataSource.query(`
    SELECT pp.*, pu."PurchaseId"
    FROM ac."PurchasePayment" pp
    LEFT JOIN ac."JournalEntry" j ON j."RefType"='PURCHASE_PAYMENT' AND j."RefId"=pp."PaymentId"
    LEFT JOIN ac."Purchase" pu ON pu."PurchaseId" = pp."PurchaseId"
    WHERE j."JournalId" IS NULL
  `);

  if (pendingPurchase.length) {
    await ensureFiscalPeriodsForDates(pendingPurchase.map((p) => p.Fecha));
  }

  for (const p of pendingPurchase) {
    try {
      const apAcct = await getSystemAccount('AP');
      const bankAcct = await getSystemAccount('BANK');
      const cashAcct = await getSystemAccount('CASH');
      const method = String(p.Method || '').toUpperCase();
      const payAcct = method.includes('EFECTIVO') ? cashAcct : bankAcct;
      if (!payAcct) throw new Error('Cuenta de pago faltante');
      await postJournal({
        Fecha: p.Fecha,
        Concepto: 'Pago de compra (backfill)',
        RefType: 'PURCHASE_PAYMENT',
        RefId: p.PaymentId,
        lines: [
          { AccountId: apAcct, Debit: Number(p.Monto||0), Credit: 0 },
          { AccountId: payAcct, Debit: 0, Credit: Number(p.Monto||0) },
        ],
      });
      created += 1;
    } catch (err) {
      console.error(`Error creando asiento para pago compra ${p.PaymentId}:`, err.message);
    }
  }

  await dataSource.destroy();
  console.log(`Asientos generados para pagos: ${created}`);
}

main().catch(async (err) => {
  console.error('Backfill de asientos de pagos falló:', err);
  if (dataSource.isInitialized) await dataSource.destroy();
  process.exit(1);
});
