require('dotenv').config();
const { dataSource } = require('../db/data-source');
const { postSaleJournal, postPurchaseJournal, postExpenseJournal, postPaymentJournal } = require('../services/accounting.service');

async function main() {
  const ds = dataSource;
  await ds.initialize();
  console.log('DB connected');

  // Ventas sin asiento
  const sales = await ds.query(`
    SELECT s.*
    FROM ac."Sale" s
    LEFT JOIN ac."JournalEntry" j ON j."RefType"='SALE' AND j."RefId"=s."SaleId"
    WHERE j."JournalId" IS NULL
  `);
  console.log(`Sales missing journal: ${sales.length}`);

  for (const s of sales) {
    const veh = (await ds.query('SELECT "Marca","Modelo","Costo" FROM ac."Vehicle" WHERE "VehicleId"=$1', [s.VehicleId]))[0] || null;
    const st = (await ds.query('SELECT "Name" FROM ac."SaleType" WHERE "TypeId"=$1', [s.TypeId]))[0];
    const saleTypeName = st ? st.Name : '';
    await postSaleJournal({ sale: s, vehicle: veh, saleTypeName });
  }

  // Compras sin asiento
  const purchases = await ds.query(`
    SELECT p.*
    FROM ac."Purchase" p
    LEFT JOIN ac."JournalEntry" j ON j."RefType"='PURCHASE' AND j."RefId"=p."PurchaseId"
    WHERE j."JournalId" IS NULL
  `);
  console.log(`Purchases missing journal: ${purchases.length}`);
  for (const p of purchases) {
    await postPurchaseJournal({ purchase: p, isCredit: false });
  }

  // Gastos sin asiento
  const expenses = await ds.query(`
    SELECT e.*
    FROM ac."Expense" e
    LEFT JOIN ac."JournalEntry" j ON j."RefType"='EXPENSE' AND j."RefId"=e."ExpenseId"
    WHERE j."JournalId" IS NULL
  `);
  console.log(`Expenses missing journal: ${expenses.length}`);
  for (const e of expenses) {
    const row = (await ds.query('SELECT "AccountId" FROM ac."ExpenseCategory" WHERE "CategoryId"=$1', [e.CategoryId]))[0];
    const categoryAccountId = row?.AccountId;
    if (categoryAccountId) {
      await postExpenseJournal({ expense: e, categoryAccountId });
    }
  }

  // Pagos de ventas sin asiento
  const payments = await ds.query(`
    SELECT p.*
    FROM ac."Payment" p
    LEFT JOIN ac."JournalEntry" j ON j."RefType"='PAYMENT' AND j."RefId"=p."PaymentId"
    WHERE j."JournalId" IS NULL
  `);
  console.log(`Sale payments missing journal: ${payments.length}`);
  for (const p of payments) {
    const sale = (await ds.query('SELECT * FROM ac."Sale" WHERE "SaleId"=$1', [p.SaleId]))[0];
    if (!sale) continue;
    const pm = (await ds.query('SELECT "AccountId" FROM ac."PaymentMethod" WHERE "MethodId"=$1', [p.MethodId]))[0];
    const methodAccountId = pm?.AccountId;
    if (methodAccountId) {
      await postPaymentJournal({ payment: p, sale, methodAccountId });
    }
  }

  console.log('Backfill complete.');
  await ds.destroy();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
