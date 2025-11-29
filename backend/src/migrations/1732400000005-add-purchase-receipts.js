class AddPurchaseReceipts1732400000005 {
  constructor() {
    this.name = 'AddPurchaseReceipts1732400000005';
    this.transaction = true;
  }

  async up(queryRunner) {
    await queryRunner.query(`
      ALTER TABLE ac."Purchase"
      ADD COLUMN IF NOT EXISTS "NumeroRecibo" VARCHAR(50);
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ac."PurchasePayment" (
        "PaymentId" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "PurchaseId" UUID NOT NULL REFERENCES ac."Purchase"("PurchaseId"),
        "Fecha" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "Monto" NUMERIC(18,2) NOT NULL,
        "Method" VARCHAR(20) NOT NULL,
        "Nota" VARCHAR(300),
        "NumeroRecibo" VARCHAR(50) NOT NULL,
        CONSTRAINT "CK_PurchasePayment_Amount" CHECK ("Monto" > 0)
      );
      CREATE INDEX IF NOT EXISTS "IX_PurchasePayment_Purchase" ON ac."PurchasePayment"("PurchaseId");
    `);
  }

  async down(queryRunner) {
    await queryRunner.query('DROP TABLE IF EXISTS ac."PurchasePayment"');
    await queryRunner.query('ALTER TABLE ac."Purchase" DROP COLUMN IF EXISTS "NumeroRecibo"');
  }
}

module.exports = AddPurchaseReceipts1732400000005;
