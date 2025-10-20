const { dataSource } = require('../db/data-source');

function auditRepo() {
  return dataSource.getRepository('AuditLog');
}

async function logAction({ userId = null, action, entity, entityId = null, dataBefore = null, dataAfter = null, ip = null }) {
  try {
    const entry = auditRepo().create({
      UserId: userId || null,
      Action: action,
      Entity: entity,
      EntityId: entityId || null,
      DataBefore: dataBefore ? JSON.stringify(dataBefore) : null,
      DataAfter: dataAfter ? JSON.stringify(dataAfter) : null,
      Ip: ip || null,
    });
    await auditRepo().save(entry);
  } catch (e) {
    // No romper flujo de negocio por error de auditoría
    // console.error('Audit error', e);
  }
}

module.exports = { logAction };

