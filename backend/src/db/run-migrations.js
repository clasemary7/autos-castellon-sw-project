const { dataSource } = require('./data-source');

async function runMigrations() {
  try {
    if (!dataSource.isInitialized) {
      await dataSource.initialize();
    }

    // Ensure target schema exists (e.g., "ac" in production)
    const schema = dataSource.options.schema || 'public';
    await dataSource.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
    await dataSource.query(`SET search_path TO "${schema}", public`);

    const results = await dataSource.runMigrations();
    results.forEach((migration) => {
      console.log(`Executed migration: ${migration.name}`);
    });
    await dataSource.destroy();
    console.log('Database ready.');
    process.exit(0);
  } catch (err) {
    console.error('Migration run failed:', err);
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
    process.exit(1);
  }
}

runMigrations();
