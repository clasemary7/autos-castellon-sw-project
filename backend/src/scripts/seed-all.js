require('dotenv').config();
const bcrypt = require('bcryptjs');
const { dataSource } = require('../db/data-source');

async function ensureRole(roleName) {
  const repo = dataSource.getRepository('Role');
  let role = await repo.findOne({ where: { Name: roleName } });
  if (!role) {
    role = repo.create({ Name: roleName });
    await repo.save(role);
  }
  return role;
}

async function ensureUser(username, password, roleName) {
  const userRepo = dataSource.getRepository('User');
  const role = await ensureRole(roleName);
  let user = await userRepo.findOne({ where: { Username: username } });
  const hash = await bcrypt.hash(password, 10);
  if (!user) {
    user = userRepo.create({
      Username: username,
      PasswordHash: hash,
      role,
      IsActive: true,
    });
  } else {
    user.PasswordHash = hash;
    user.role = role;
    user.IsActive = true;
  }
  await userRepo.save(user);
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randDate() {
  const now = Date.now();
  const past = now - 1000 * 60 * 60 * 24 * 90; // 90 days back
  const ts = past + Math.random() * (now - past);
  return new Date(ts);
}

async function main() {
  await dataSource.initialize();
  const queryRunner = dataSource.createQueryRunner();

  // Limpia datos (conserva usuarios/roles/catalogos)
  const tables = [
    '"ac"."JournalLine"',
    '"ac"."JournalEntry"',
    '"ac"."Payment"',
    '"ac"."Sale"',
    '"ac"."PurchasePayment"',
    '"ac"."Purchase"',
    '"ac"."Expense"',
    '"ac"."Vehicle"',
    '"ac"."Client"',
  ];
  await queryRunner.query(`TRUNCATE ${tables.join(', ')} RESTART IDENTITY CASCADE`);

  // Asegura usuarios base
  await ensureUser('admin', 'admin123', 'Dueño');
  await ensureUser('vendedor', 'vendedor123', 'Vendedor');
  await ensureUser('contador', 'contador123', 'Contador');

  // Repos
  const vehicleRepo = dataSource.getRepository('Vehicle');
  const purchaseRepo = dataSource.getRepository('Purchase');
  const purchasePayRepo = dataSource.getRepository('PurchasePayment');
  const clientRepo = dataSource.getRepository('Client');
  const saleRepo = dataSource.getRepository('Sale');
  const payRepo = dataSource.getRepository('Payment');
  const expenseRepo = dataSource.getRepository('Expense');
  const journalRepo = dataSource.getRepository('JournalEntry');
  const journalLineRepo = dataSource.getRepository('JournalLine');
  const accountRepo = dataSource.getRepository('Account');

  // Catalogos
  // Asegura catálogos mínimos
  const statuses = ['DISPONIBLE', 'VENDIDO', 'RESERVADO'];
  const saleTypes = [{ TypeId: 1, Name: 'CONTADO' }, { TypeId: 2, Name: 'CRÉDITO' }];
  const paymentMethods = [
    { MethodId: 1, Name: 'EFECTIVO' },
    { MethodId: 2, Name: 'TRANSFERENCIA' },
    { MethodId: 3, Name: 'TARJETA' },
    { MethodId: 4, Name: 'DEPOSITO' },
  ];
  const expenseCats = [1, 2, 3, 4, 5];

  for (let i = 0; i < statuses.length; i++) {
    await queryRunner.query(
      'INSERT INTO ac."VehicleStatus"("StatusId","Name") VALUES ($1,$2) ON CONFLICT ("StatusId") DO NOTHING',
      [i + 1, statuses[i]]
    );
  }
  for (const st of saleTypes) {
    await queryRunner.query(
      'INSERT INTO ac."SaleType"("TypeId","Name") VALUES ($1,$2) ON CONFLICT ("TypeId") DO NOTHING',
      [st.TypeId, st.Name]
    );
  }
  for (const pm of paymentMethods) {
    await queryRunner.query(
      'INSERT INTO ac."PaymentMethod"("MethodId","Name") VALUES ($1,$2) ON CONFLICT ("MethodId") DO NOTHING',
      [pm.MethodId, pm.Name]
    );
  }
  for (let i = 1; i <= 5; i++) {
    await queryRunner.query(
      'INSERT INTO ac."ExpenseCategory"("CategoryId","Name") VALUES ($1,$2) ON CONFLICT ("CategoryId") DO NOTHING',
      [i, `CAT-${i}`]
    );
  }

  // Vehículos
  const vehiclesSeed = [
    ['Toyota', 'Corolla', 2021, 'Blanco'],
    ['Toyota', 'Hilux', 2019, 'Rojo'],
    ['Honda', 'Civic', 2020, 'Gris'],
    ['Honda', 'CR-V', 2018, 'Negro'],
    ['Nissan', 'Sentra', 2022, 'Azul'],
    ['Nissan', 'Versa', 2020, 'Plata'],
    ['Kia', 'Sportage', 2019, 'Gris'],
    ['Kia', 'Rio', 2021, 'Negro'],
    ['Mazda', '3', 2021, 'Blanco'],
    ['Mazda', 'CX-5', 2020, 'Rojo'],
    ['Hyundai', 'Tucson', 2018, 'Gris'],
    ['Hyundai', 'Accent', 2021, 'Blanco'],
    ['Chevrolet', 'Tracker', 2020, 'Gris'],
    ['Chevrolet', 'Aveo', 2019, 'Plata'],
    ['Ford', 'Ranger', 2020, 'Azul'],
    ['Ford', 'Focus', 2018, 'Rojo'],
    ['Volkswagen', 'Jetta', 2021, 'Negro'],
    ['Volkswagen', 'Gol', 2019, 'Blanco'],
    ['Suzuki', 'Vitara', 2020, 'Gris'],
    ['Subaru', 'Forester', 2021, 'Verde'],
  ];

  const vehicles = [];
  for (let i = 0; i < vehiclesSeed.length; i++) {
    const [marca, modelo, anio, color] = vehiclesSeed[i];
    const costo = 12000 + i * 500;
    const precio = costo * 1.25;
    const v = vehicleRepo.create({
      VIN: `VIN-SEED-${(i + 1).toString().padStart(4, '0')}`,
      Placa: `M-${(1000 + i).toString().padStart(4, '0')}`,
      Marca: marca,
      Modelo: modelo,
      Anio: anio,
      Color: color,
      Costo: costo,
      PrecioVenta: precio,
      Impuestos: 0,
      NumeroChasis: `CH-${(i + 1).toString().padStart(4, '0')}`,
      NumeroMotor: `MO-${(i + 1).toString().padStart(4, '0')}`,
      StatusId: 1, // DISPONIBLE
      FechaIngreso: randDate(),
    });
    vehicles.push(await vehicleRepo.save(v));
  }

  // Compras y pagos de compra (uno por vehículo)
  for (const v of vehicles) {
    const purchase = purchaseRepo.create({
      VehicleId: v.VehicleId,
      Fecha: randDate(),
      Proveedor: `Proveedor ${v.Marca}`,
      CostoTotal: v.Costo,
      Notas: 'Compra seed',
      NumeroRecibo: `COMP-${v.Placa}`,
    });
    const saved = await purchaseRepo.save(purchase);
    const pay = purchasePayRepo.create({
      PurchaseId: saved.PurchaseId,
      Fecha: randDate(),
      Monto: v.Costo,
      Method: pick(paymentMethods).Name,
      Nota: 'Pago compra seed',
      NumeroRecibo: `PC-${v.Placa}`,
    });
    await purchasePayRepo.save(pay);
  }

  // Clientes
  const clientsSeed = [
    ['Juan Pérez', '001-010101-0001', '5555-0001'],
    ['María López', '001-020202-0002', '5555-0002'],
    ['Carlos Gómez', '001-030303-0003', '5555-0003'],
    ['Ana Torres', '001-040404-0004', '5555-0004'],
    ['Luis Martínez', '001-050505-0005', '5555-0005'],
    ['Sofía Rivera', '001-060606-0006', '5555-0006'],
    ['Pedro Castillo', '001-070707-0007', '5555-0007'],
    ['Laura Sánchez', '001-080808-0008', '5555-0008'],
  ];

  const clients = [];
  for (const [name, doc, phone] of clientsSeed) {
    const c = clientRepo.create({
      Name: name,
      DocId: doc,
      Phone: phone,
      Email: `${name.split(' ')[0].toLowerCase()}@example.com`,
      Address: 'Direccion seed',
      City: 'Ciudad seed',
    });
    clients.push(await clientRepo.save(c));
  }

  // Ventas y pagos
  const sales = [];
  const soldVehicles = vehicles.slice(0, 12); // 12 ventas máximo
  for (let i = 0; i < soldVehicles.length; i++) {
    const v = soldVehicles[i];
    const tipo = i % 3 === 0 ? 2 : 1; // algunos a crédito
    const client = pick(clients);
    const sale = saleRepo.create({
      VehicleId: v.VehicleId,
      Fecha: randDate(),
      Precio: v.PrecioVenta || v.Costo * 1.2,
      TypeId: tipo,
      ClientId: client.ClientId,
      VendedorId: null,
      Observaciones: 'Venta seed',
    });
    const savedSale = await saleRepo.save(sale);
    sales.push(savedSale);
    // Actualiza status del vehículo
    v.StatusId = 2; // VENDIDO
    await vehicleRepo.save(v);

    // Pagos
    if (tipo === 1) {
      const pay = payRepo.create({
        SaleId: savedSale.SaleId,
        Fecha: randDate(),
        Monto: savedSale.Precio,
        MethodId: pick(paymentMethods).MethodId,
        NumeroRecibo: `VEN-${v.Placa}`,
        Nota: 'Pago contado seed',
      });
      await payRepo.save(pay);
    } else {
      const first = payRepo.create({
        SaleId: savedSale.SaleId,
        Fecha: randDate(),
        Monto: savedSale.Precio * 0.4,
        MethodId: pick(paymentMethods).MethodId,
        NumeroRecibo: `VEN-${v.Placa}-1`,
        Nota: 'Pago crédito seed 1',
      });
      const second = payRepo.create({
        SaleId: savedSale.SaleId,
        Fecha: randDate(),
        Monto: savedSale.Precio * 0.6,
        MethodId: pick(paymentMethods).MethodId,
        NumeroRecibo: `VEN-${v.Placa}-2`,
        Nota: 'Pago crédito seed 2',
      });
      await payRepo.save(first);
      await payRepo.save(second);
    }
  }

  // Gastos vinculados a vehículos
  for (let i = 0; i < 8; i++) {
    const v = pick(vehicles);
    const exp = expenseRepo.create({
      VehicleId: v.VehicleId,
      Fecha: randDate(),
      Monto: 150 + i * 10,
      CategoryId: pick(expenseCats),
      Nota: 'Gasto seed',
    });
    await expenseRepo.save(exp);
  }

  // Asientos contables
  const accounts = {};
  async function ensureAccount(code, name, type) {
    let acc = await accountRepo.findOne({ where: { Code: code } });
    if (!acc) {
      acc = accountRepo.create({ Code: code, Name: name, Type: type, IsActive: true });
      acc = await accountRepo.save(acc);
    }
    accounts[code] = acc;
  }
  await ensureAccount('1000', 'Efectivo', 'ASSET');
  await ensureAccount('1010', 'Banco', 'ASSET');
  await ensureAccount('1400', 'Inventario Vehiculos', 'ASSET');
  await ensureAccount('2000', 'Cuentas por Pagar', 'LIABILITY');
  await ensureAccount('4000', 'Ingresos por Venta', 'REVENUE');
  await ensureAccount('5000', 'Costo de Ventas', 'COGS');
  await ensureAccount('5100', 'Gastos Operativos', 'EXPENSE');

  const entry1 = await journalRepo.save(journalRepo.create({
    Fecha: randDate(),
    Concepto: 'Compra inventario seed',
    RefType: 'PURCHASE',
    RefId: null,
    SupportDocNumber: 'J-SEED-1',
    SupportDocDescription: 'Compra',
    CreatedAt: new Date(),
  }));
  if (accounts['1400'] && accounts['2000']) {
    await journalLineRepo.save([
      journalLineRepo.create({ JournalId: entry1.JournalId, AccountId: accounts['1400'].AccountId, Debit: 5000, Credit: 0, Nota: 'Inventario' }),
      journalLineRepo.create({ JournalId: entry1.JournalId, AccountId: accounts['2000'].AccountId, Debit: 0, Credit: 5000, Nota: 'Cuentas por pagar' }),
    ]);
  }

  const entry2 = await journalRepo.save(journalRepo.create({
    Fecha: randDate(),
    Concepto: 'Venta seed',
    RefType: 'SALE',
    RefId: sales[0]?.SaleId || null,
    SupportDocNumber: 'J-SEED-2',
    SupportDocDescription: 'Venta',
    CreatedAt: new Date(),
  }));
  if (accounts['1000'] && accounts['4000'] && accounts['5000'] && accounts['1400']) {
    await journalLineRepo.save([
      journalLineRepo.create({ JournalId: entry2.JournalId, AccountId: accounts['1000'].AccountId, Debit: 7000, Credit: 0, Nota: 'Cobro' }),
      journalLineRepo.create({ JournalId: entry2.JournalId, AccountId: accounts['4000'].AccountId, Debit: 0, Credit: 7000, Nota: 'Ingreso' }),
      journalLineRepo.create({ JournalId: entry2.JournalId, AccountId: accounts['5000'].AccountId, Debit: 3000, Credit: 0, Nota: 'Costo' }),
      journalLineRepo.create({ JournalId: entry2.JournalId, AccountId: accounts['1400'].AccountId, Debit: 0, Credit: 3000, Nota: 'Salida inventario' }),
    ]);
  }

  const entry3 = await journalRepo.save(journalRepo.create({
    Fecha: randDate(),
    Concepto: 'Gasto operativo seed',
    RefType: 'EXPENSE',
    RefId: null,
    SupportDocNumber: 'J-SEED-3',
    SupportDocDescription: 'Gasto',
    CreatedAt: new Date(),
  }));
  if (accounts['5100'] && accounts['1010']) {
    await journalLineRepo.save([
      journalLineRepo.create({ JournalId: entry3.JournalId, AccountId: accounts['5100'].AccountId, Debit: 800, Credit: 0, Nota: 'Gasto' }),
      journalLineRepo.create({ JournalId: entry3.JournalId, AccountId: accounts['1010'].AccountId, Debit: 0, Credit: 800, Nota: 'Banco' }),
    ]);
  }

  await dataSource.destroy();
  console.log('Seed completo: vehiculos, compras, ventas, pagos, gastos, asientos.');
}

main().catch(async (err) => {
  console.error('Seed de base falló:', err);
  if (dataSource.isInitialized) await dataSource.destroy();
  process.exit(1);
});
