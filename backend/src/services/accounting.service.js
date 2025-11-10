const { dataSource } = require('../db/data-source');

async function getSystemAccount(key) {
  const row = (await dataSource.query('SELECT "AccountId" FROM ac."SystemAccount" WHERE "Key"=$1', [key]))[0];
  if (!row) throw new Error(`Cuenta del sistema faltante: ${key}`);
  return Number(row.AccountId);
}

async function postJournal({ Fecha, Concepto, RefType, RefId, lines }) {
  // lines: [{ AccountId, Debit, Credit, VehicleId?, ClientId?, Nota? }]
  if (!Array.isArray(lines) || lines.length === 0) throw new Error('Asiento sin líneas');
  const totalD = lines.reduce((s, l) => s + Number(l.Debit || 0), 0);
  const totalC = lines.reduce((s, l) => s + Number(l.Credit || 0), 0);
  if (Number(totalD.toFixed(2)) !== Number(totalC.toFixed(2))) throw new Error('Asiento desbalanceado');

  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  try {
    await queryRunner.startTransaction();
    const jr = await queryRunner.manager.insert('JournalEntry', {
      Fecha: new Date(Fecha || new Date()).toISOString(),
      Concepto: Concepto || 'Asiento',
      RefType: RefType || null,
      RefId: RefId || null,
      CreatedAt: new Date().toISOString(),
    });
    const JournalId = jr.identifiers[0].JournalId || jr.raw[0]?.JournalId;
    for (const l of lines) {
      await queryRunner.manager.insert('JournalLine', {
        JournalId,
        AccountId: l.AccountId,
        Debit: Number(l.Debit || 0),
        Credit: Number(l.Credit || 0),
        VehicleId: l.VehicleId || null,
        ClientId: l.ClientId || null,
        Nota: l.Nota || null,
      });
    }
    await queryRunner.commitTransaction();
    return { JournalId };
  } catch (e) {
    await queryRunner.rollbackTransaction();
    throw e;
  } finally {
    await queryRunner.release();
  }
}

async function postSaleJournal({ sale, vehicle, saleTypeName }) {
  const isCredit = (saleTypeName || '').toUpperCase().includes('CRÉDITO') || (saleTypeName || '').toUpperCase().includes('CREDITO') || (saleTypeName || '').includes('CRA');
  const cashAcct = await getSystemAccount('CASH');
  const bankAcct = await getSystemAccount('BANK');
  const arAcct = await getSystemAccount('AR');
  const invAcct = await getSystemAccount('INVENTORY');
  const revAcct = await getSystemAccount('REVENUE');
  const cogsAcct = await getSystemAccount('COGS');

  const price = Number(sale.Precio || 0);
  const cost = Number(vehicle?.Costo || 0);
  const debitCashOrAr = isCredit ? { AccountId: arAcct, Debit: price, Credit: 0 } : { AccountId: cashAcct, Debit: price, Credit: 0 };
  return postJournal({
    Fecha: sale.Fecha,
    Concepto: `Venta vehículo ${vehicle?.Marca || ''} ${vehicle?.Modelo || ''}`.trim(),
    RefType: 'SALE',
    RefId: sale.SaleId,
    lines: [
      debitCashOrAr,
      { AccountId: revAcct, Debit: 0, Credit: price },
      { AccountId: cogsAcct, Debit: cost, Credit: 0 },
      { AccountId: invAcct, Debit: 0, Credit: cost },
    ],
  });
}

async function postPaymentJournal({ payment, sale, methodAccountId }) {
  const arAcct = await getSystemAccount('AR');
  const accountId = methodAccountId; // cash/bank
  return postJournal({
    Fecha: payment.Fecha,
    Concepto: 'Cobro de venta',
    RefType: 'PAYMENT', RefId: payment.PaymentId,
    lines: [
      { AccountId: accountId, Debit: Number(payment.Monto||0), Credit: 0 },
      { AccountId: arAcct, Debit: 0, Credit: Number(payment.Monto||0) },
    ],
  });
}

async function postPurchaseJournal({ purchase, isCredit }) {
  const invAcct = await getSystemAccount('INVENTORY');
  const cashAcct = await getSystemAccount('CASH');
  const apAcct = isCredit ? await getSystemAccount('AP').catch(()=>null) : null;
  const creditAccount = isCredit && apAcct ? apAcct : cashAcct;
  return postJournal({
    Fecha: purchase.Fecha,
    Concepto: isCredit ? 'Compra de vehículo (crédito)' : 'Compra de vehículo',
    RefType: 'PURCHASE', RefId: purchase.PurchaseId,
    lines: [
      { AccountId: invAcct, Debit: Number(purchase.CostoTotal||0), Credit: 0 },
      { AccountId: creditAccount, Debit: 0, Credit: Number(purchase.CostoTotal||0) },
    ],
  });
}

async function postExpenseJournal({ expense, categoryAccountId }) {
  const accountId = categoryAccountId;
  // Prefer BANK for non-cash? For now assume cash unless category indicates otherwise
  const cashAcct = await getSystemAccount('CASH');
  return postJournal({
    Fecha: expense.Fecha,
    Concepto: 'Registro de gasto',
    RefType: 'EXPENSE', RefId: expense.ExpenseId,
    lines: [
      { AccountId: accountId, Debit: Number(expense.Monto||0), Credit: 0 },
      { AccountId: cashAcct, Debit: 0, Credit: Number(expense.Monto||0) },
    ],
  });
}

module.exports = {
  getSystemAccount,
  postJournal,
  postSaleJournal,
  postPaymentJournal,
  postPurchaseJournal,
  postExpenseJournal,
};
