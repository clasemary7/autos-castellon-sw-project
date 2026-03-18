const { dataSource } = require('../db/data-source');
const { parseLocalDateTime, toLocalDateTime } = require('../utils/date');

async function getSystemAccount(key) {
  const row = (await dataSource.query('SELECT "AccountId" FROM ac."SystemAccount" WHERE "Key"=$1', [key]))[0];
  if (!row) throw new Error(`Cuenta del sistema faltante: ${key}`);
  return Number(row.AccountId);
}

async function ensureFiscalPeriodOpen(year, month, queryRunner) {
  const q = queryRunner ? queryRunner.query.bind(queryRunner) : dataSource.query.bind(dataSource);
  const rows = await q(
    'SELECT "Closed" FROM ac."FiscalPeriod" WHERE "Year"=$1 AND "Month"=$2',
    [year, month]
  );
  if (!rows || rows.length === 0) {
    await q(
      'INSERT INTO ac."FiscalPeriod"("Year","Month","Closed") VALUES ($1,$2,FALSE) ON CONFLICT ("Year","Month") DO NOTHING',
      [year, month]
    );
    return { Closed: false };
  }
  return rows[0];
}

async function postJournal({ Fecha, Concepto, RefType, RefId, SupportDocNumber, SupportDocDescription, lines, queryRunner }) {
  // lines: [{ AccountId, Debit, Credit, VehicleId?, ClientId?, Nota? }]
  if (!Fecha) throw new Error('Fecha requerida');
  const dt = parseLocalDateTime(Fecha);
  if (Number.isNaN(dt.getTime())) throw new Error('Fecha invalida');
  const conceptoStr = String(Concepto || '').trim();
  if (!conceptoStr) throw new Error('Concepto requerido');
  if (conceptoStr.length > 200) throw new Error('Concepto demasiado largo (max 200)');
  const docNum = SupportDocNumber ? String(SupportDocNumber).trim() : null;
  if (docNum && docNum.length > 100) throw new Error('Numero de documento soporte demasiado largo (max 100)');
  const docDesc = SupportDocDescription ? String(SupportDocDescription).trim() : null;
  if (docDesc && docDesc.length > 300) throw new Error('Descripcion de documento soporte demasiado larga (max 300)');
  if (!Array.isArray(lines) || lines.length === 0) throw new Error('Asiento sin lineas');
  if (lines.length < 2) throw new Error('El asiento requiere al menos dos lineas');

  // Validar periodo fiscal
  const year = dt.getFullYear();
  const month = dt.getMonth() + 1;
  const period = await ensureFiscalPeriodOpen(year, month, queryRunner);
  if (period?.Closed) throw new Error('Periodo fiscal cerrado');

  const accountIds = new Set();
  let totalD = 0;
  let totalC = 0;
  for (const l of lines) {
    const accId = Number(l.AccountId);
    if (!Number.isInteger(accId) || accId <= 0) throw new Error('Cuenta invalida');
    accountIds.add(accId);
    const debit = Number(l.Debit || 0);
    const credit = Number(l.Credit || 0);
    if (debit < 0 || credit < 0) throw new Error('Montos no pueden ser negativos');
    if (debit > 0 && credit > 0) throw new Error('Una linea no puede tener debito y credito simultaneamente');
    if (debit === 0 && credit === 0) throw new Error('Cada linea debe tener debito o credito');
    if (l.Nota && String(l.Nota).length > 300) throw new Error('Nota demasiado larga (max 300)');
    totalD += debit;
    totalC += credit;
  }
  if (Number(totalD.toFixed(2)) !== Number(totalC.toFixed(2))) throw new Error('Asiento desbalanceado');
  if (Number(totalD.toFixed(2)) === 0) throw new Error('El asiento no puede ser de importe cero');

  // Verificar cuentas existentes
  const ids = Array.from(accountIds);
  if (ids.length) {
    const ph = ids.map((_, i) => `$${i + 1}`).join(',');
    const q = queryRunner ? queryRunner.query.bind(queryRunner) : dataSource.query.bind(dataSource);
    const rows = await q(`SELECT "AccountId" FROM ac."Account" WHERE "AccountId" IN (${ph})`, ids);
    const found = new Set((rows || []).map(r => Number(r.AccountId)));
    const missing = ids.filter(id => !found.has(Number(id)));
    if (missing.length) throw new Error(`Cuenta inexistente: ${missing[0]}`);
  }

  const insertWithManager = async (manager) => {
    const jr = await manager.insert('JournalEntry', {
      Fecha: toLocalDateTime(dt),
      Concepto: conceptoStr,
      RefType: RefType || null,
      RefId: RefId || null,
      SupportDocNumber: docNum,
      SupportDocDescription: docDesc,
      CreatedAt: new Date().toISOString(),
    });
    const JournalId = jr.identifiers[0].JournalId || jr.raw[0]?.JournalId;
    for (const l of lines) {
      await manager.insert('JournalLine', {
        JournalId,
        AccountId: Number(l.AccountId),
        Debit: Number(l.Debit || 0),
        Credit: Number(l.Credit || 0),
        VehicleId: l.VehicleId || null,
        ClientId: l.ClientId || null,
        Nota: l.Nota || null,
      });
    }
    return { JournalId };
  };

  if (queryRunner) {
    return insertWithManager(queryRunner.manager);
  }

  const qr = dataSource.createQueryRunner();
  await qr.connect();
  try {
    await qr.startTransaction();
    const result = await insertWithManager(qr.manager);
    await qr.commitTransaction();
    return result;
  } catch (e) {
    await qr.rollbackTransaction();
    throw e;
  } finally {
    await qr.release();
  }
}

async function postSaleJournal({ sale, vehicle, saleTypeName }) {
  const isCredit = (saleTypeName || '').toUpperCase().includes('CRA%DITO') || (saleTypeName || '').toUpperCase().includes('CREDITO') || (saleTypeName || '').includes('CRA');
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
    Concepto: `Venta vehiculo ${vehicle?.Marca || ''} ${vehicle?.Modelo || ''}`.trim(),
    RefType: 'SALE',
    RefId: sale.SaleId,
    lines: [
      debitCashOrAr,
      { AccountId: revAcct, Debit: 0, Credit: price },
      { AccountId: cogsAcct, Debit: cost, Credit: 0 },
      { AccountId: invAcct, Debit: 0, Credit: cost },
    ],
    queryRunner: sale.__queryRunner,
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
    queryRunner: payment.__queryRunner,
  });
}

async function postPurchaseJournal({ purchase, isCredit }) {
  const invAcct = await getSystemAccount('INVENTORY');
  const cashAcct = await getSystemAccount('CASH');
  const apAcct = isCredit ? await getSystemAccount('AP').catch(()=>null) : null;
  const creditAccount = isCredit && apAcct ? apAcct : cashAcct;
  return postJournal({
    Fecha: purchase.Fecha,
    Concepto: isCredit ? 'Compra de vehiculo (credito)' : 'Compra de vehiculo',
    RefType: 'PURCHASE', RefId: purchase.PurchaseId,
    lines: [
      { AccountId: invAcct, Debit: Number(purchase.CostoTotal||0), Credit: 0 },
      { AccountId: creditAccount, Debit: 0, Credit: Number(purchase.CostoTotal||0) },
    ],
    queryRunner: purchase.__queryRunner,
  });
}

async function postExpenseJournal({ expense, categoryAccountId }) {
  const accountId = categoryAccountId;
  const cashAcct = await getSystemAccount('CASH');
  return postJournal({
    Fecha: expense.Fecha,
    Concepto: 'Registro de gasto',
    RefType: 'EXPENSE', RefId: expense.ExpenseId,
    lines: [
      { AccountId: accountId, Debit: Number(expense.Monto||0), Credit: 0 },
      { AccountId: cashAcct, Debit: 0, Credit: Number(expense.Monto||0) },
    ],
    queryRunner: expense.__queryRunner,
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
