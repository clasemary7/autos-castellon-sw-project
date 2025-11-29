class AddClientAddressCity1732400000002 {
  constructor() {
    this.name = 'AddClientAddressCity1732400000002';
    this.transaction = true;
  }

  async up(queryRunner) {
    await queryRunner.query('ALTER TABLE ac."Client" ADD COLUMN IF NOT EXISTS "Address" VARCHAR(200)');
    await queryRunner.query('ALTER TABLE ac."Client" ADD COLUMN IF NOT EXISTS "City" VARCHAR(120)');
  }

  async down(queryRunner) {
    await queryRunner.query('ALTER TABLE ac."Client" DROP COLUMN IF EXISTS "City"');
    await queryRunner.query('ALTER TABLE ac."Client" DROP COLUMN IF EXISTS "Address"');
  }
}

module.exports = AddClientAddressCity1732400000002;
