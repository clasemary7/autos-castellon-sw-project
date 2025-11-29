class AddJournalSupport1732400000006 {
  constructor() {
    this.name = 'AddJournalSupport1732400000006';
    this.transaction = true;
  }

  async up(queryRunner) {
    await queryRunner.query('ALTER TABLE ac."JournalEntry" ADD COLUMN IF NOT EXISTS "SupportDocNumber" VARCHAR(100)');
    await queryRunner.query('ALTER TABLE ac."JournalEntry" ADD COLUMN IF NOT EXISTS "SupportDocDescription" VARCHAR(300)');
  }

  async down(queryRunner) {
    await queryRunner.query('ALTER TABLE ac."JournalEntry" DROP COLUMN IF EXISTS "SupportDocDescription"');
    await queryRunner.query('ALTER TABLE ac."JournalEntry" DROP COLUMN IF EXISTS "SupportDocNumber"');
  }
}

module.exports = AddJournalSupport1732400000006;
