class AddPaymentReceipt1732400000003 {
  constructor() {
    this.name = 'AddPaymentReceipt1732400000003';
    this.transaction = true;
  }

  async up(queryRunner) {
    await queryRunner.query('ALTER TABLE ac."Payment" ADD COLUMN IF NOT EXISTS "NumeroRecibo" VARCHAR(120)');
  }

  async down(queryRunner) {
    await queryRunner.query('ALTER TABLE ac."Payment" DROP COLUMN IF EXISTS "NumeroRecibo"');
  }
}

module.exports = AddPaymentReceipt1732400000003;
