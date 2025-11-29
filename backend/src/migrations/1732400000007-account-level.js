class AccountLevel1732400000007 {
  constructor() {
    this.name = 'AccountLevel1732400000007';
    this.transaction = true;
  }

  async up(queryRunner) {
    await queryRunner.query(`ALTER TABLE ac."Account" ADD COLUMN IF NOT EXISTS "Level" VARCHAR(20) NOT NULL DEFAULT 'DETALLE'`);
  }

  async down(queryRunner) {
    await queryRunner.query('ALTER TABLE ac."Account" DROP COLUMN IF EXISTS "Level"');
  }
}

module.exports = AccountLevel1732400000007;
