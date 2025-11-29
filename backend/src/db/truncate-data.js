const { dataSource } = require('./data-source');

async function truncateAll() {
  try {
    if (!dataSource.isInitialized) {
      await dataSource.initialize();
    }

    const schema = dataSource.options.schema || 'public';
    const skipped = new Set(['User', 'Role']);
    const tables = Array.from(
      new Set(
        dataSource.entityMetadatas
          .filter((m) => !skipped.has(m.name))
          .map((m) => `"${schema}"."${m.tableName}"`)
      )
    );

    if (!tables.length) {
      console.log('No hay tablas que truncar (se omitieron User y Role).');
      await dataSource.destroy();
      process.exit(0);
    }

    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.startTransaction();
    try {
      const sql = `TRUNCATE ${tables.join(', ')} RESTART IDENTITY CASCADE`;
      await queryRunner.query(sql);
      await queryRunner.commitTransaction();
      console.log('Base de datos limpiada (todas las tablas truncadas).');
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
      await dataSource.destroy();
    }
    process.exit(0);
  } catch (err) {
    console.error('Falló el truncado de la base de datos:', err);
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
    process.exit(1);
  }
}

truncateAll();
