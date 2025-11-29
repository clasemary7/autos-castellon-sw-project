#!/usr/bin/env node
// Simple CSV importer for vehicles. Intended for small batches and MVP use.
const fs = require('fs');
const path = require('path');
const { dataSource } = require('../src/db/data-source');

const VEHICLE_HEADERS = [
  'VIN',
  'Placa',
  'Marca',
  'Modelo',
  'Anio',
  'Color',
  'Costo',
  'PrecioVenta',
  'Impuestos',
  'StatusId',
  'FechaIngreso',
];

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 1) {
    const [key, value] = argv[i].split('=');
    if (key === '--file') args.file = value || argv[i + 1];
    if (key === '--dry-run') args.dryRun = true;
  }
  return args;
}

function readCsv(filePath) {
  const text = fs.readFileSync(filePath, 'utf8');
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) throw new Error('CSV requires a header row and at least one data row');
  const headers = lines[0].split(',').map((h) => h.trim());
  const rows = lines.slice(1).map((line, idx) => {
    const cols = line.split(',').map((c) => c.trim());
    const row = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? '';
    });
    return { row, line: idx + 2 };
  });
  return { headers, rows };
}

function validateHeaders(headers) {
  const missing = VEHICLE_HEADERS.filter((h) => !headers.includes(h));
  if (missing.length) {
    throw new Error(`CSV header missing required columns: ${missing.join(', ')}`);
  }
}

function toVehicle(row) {
  return {
    VIN: row.VIN || null,
    Placa: row.Placa || null,
    Marca: row.Marca || '',
    Modelo: row.Modelo || '',
    Anio: row.Anio ? Number(row.Anio) : null,
    Color: row.Color || null,
    Costo: row.Costo ? Number(row.Costo) : 0,
    PrecioVenta: row.PrecioVenta ? Number(row.PrecioVenta) : null,
    Impuestos: row.Impuestos ? Number(row.Impuestos) : 0,
    StatusId: row.StatusId ? Number(row.StatusId) : 1,
    FechaIngreso: row.FechaIngreso
      ? new Date(row.FechaIngreso)
      : new Date(),
  };
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.file) {
    console.error('Usage: node scripts/import-vehicles-csv.js --file=path/to/file.csv [--dry-run]');
    process.exit(1);
  }
  const filePath = path.resolve(process.cwd(), args.file);
  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }

  const { headers, rows } = readCsv(filePath);
  validateHeaders(headers);

  const vehicles = rows.map(({ row, line }) => {
    const record = toVehicle(row);
    if (!record.Marca || !record.Modelo || !record.Anio) {
      throw new Error(`Line ${line}: Marca, Modelo y Anio son obligatorios`);
    }
    return record;
  });

  if (args.dryRun) {
    console.log(`Dry run: ${vehicles.length} vehicles ready to import`);
    process.exit(0);
  }

  await dataSource.initialize();
  const repo = dataSource.getRepository('Vehicle');
  const result = await repo.save(vehicles);
  console.log(`Imported ${result.length} vehicles from ${path.basename(filePath)}`);
  await dataSource.destroy();
}

main().catch((err) => {
  console.error('Import failed:', err.message);
  process.exit(1);
});
