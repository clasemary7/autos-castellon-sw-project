class AddChassisEngine1732400000001 {
  constructor() {
    this.name = 'AddChassisEngine1732400000001';
    this.transaction = true;
  }

  async up(queryRunner) {
    await queryRunner.query('ALTER TABLE ac."Vehicle" ADD COLUMN IF NOT EXISTS "NumeroChasis" VARCHAR(60)');
    await queryRunner.query('ALTER TABLE ac."Vehicle" ADD COLUMN IF NOT EXISTS "NumeroMotor" VARCHAR(60)');
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS "UX_Vehicle_NumeroChasis" ON ac."Vehicle"("NumeroChasis") WHERE "NumeroChasis" IS NOT NULL');
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS "UX_Vehicle_NumeroMotor" ON ac."Vehicle"("NumeroMotor") WHERE "NumeroMotor" IS NOT NULL');
  }

  async down(queryRunner) {
    await queryRunner.query('DROP INDEX IF EXISTS "UX_Vehicle_NumeroMotor"');
    await queryRunner.query('DROP INDEX IF EXISTS "UX_Vehicle_NumeroChasis"');
    await queryRunner.query('ALTER TABLE ac."Vehicle" DROP COLUMN IF EXISTS "NumeroMotor"');
    await queryRunner.query('ALTER TABLE ac."Vehicle" DROP COLUMN IF EXISTS "NumeroChasis"');
  }
}

module.exports = AddChassisEngine1732400000001;
