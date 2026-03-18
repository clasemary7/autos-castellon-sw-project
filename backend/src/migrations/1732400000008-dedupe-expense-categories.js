class DedupeExpenseCategories1732400000008 {
  constructor() {
    this.name = 'DedupeExpenseCategories1732400000008';
    this.transaction = true;
  }

  normalizeCategoryName(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .trim();
  }

  async up(queryRunner) {
    const canonicalNames = new Map([
      ['TRAMITES', 'TRÁMITES'],
      ['MANTENIMIENTO', 'MANTENIMIENTO'],
      ['REPARACION', 'REPARACIÓN'],
      ['LAVADO', 'LAVADO'],
      ['OTROS', 'OTROS'],
    ]);

    const rows = await queryRunner.query(
      'SELECT "CategoryId","Name","AccountId" FROM ac."ExpenseCategory" ORDER BY "CategoryId" ASC'
    );
    if (!rows.length) return;

    const grouped = new Map();
    for (const row of rows) {
      const key = this.normalizeCategoryName(row.Name);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(row);
    }

    for (const [key, group] of grouped.entries()) {
      const canonicalName = canonicalNames.get(key);
      if (!canonicalName || !group.length) continue;

      let keep = group.find((r) => r.Name === canonicalName);
      if (!keep) keep = group[0];

      if (keep.Name !== canonicalName) {
        await queryRunner.query(
          'UPDATE ac."ExpenseCategory" SET "Name"=$1 WHERE "CategoryId"=$2',
          [canonicalName, keep.CategoryId]
        );
      }

      if (!keep.AccountId) {
        const donor = group.find((r) => r.CategoryId !== keep.CategoryId && r.AccountId);
        if (donor) {
          await queryRunner.query(
            'UPDATE ac."ExpenseCategory" SET "AccountId"=$1 WHERE "CategoryId"=$2 AND "AccountId" IS NULL',
            [donor.AccountId, keep.CategoryId]
          );
        }
      }

      for (const row of group) {
        if (row.CategoryId === keep.CategoryId) continue;

        await queryRunner.query(
          'UPDATE ac."Expense" SET "CategoryId"=$1 WHERE "CategoryId"=$2',
          [keep.CategoryId, row.CategoryId]
        );
        await queryRunner.query(
          'DELETE FROM ac."ExpenseCategory" WHERE "CategoryId"=$1',
          [row.CategoryId]
        );
      }
    }
  }

  async down() {
    // Irreversible: this migration merges duplicated categories and rewires FK references.
  }
}

module.exports = DedupeExpenseCategories1732400000008;
