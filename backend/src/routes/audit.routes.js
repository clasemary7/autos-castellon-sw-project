const express = require('express');
const { requireRole } = require('../middleware/auth');
const { dataSource } = require('../db/data-source');

const router = express.Router();

router.get('/', requireRole('Dueño', 'Contador'), async (req, res) => {
  try {
    const take = Math.min(parseInt(req.query.limit || '100', 10), 500);
    const skip = Math.max(parseInt(req.query.offset || '0', 10), 0);
    const { action, entity } = req.query;
    const repo = dataSource.getRepository('AuditLog');
    const qb = repo.createQueryBuilder('a')
      .orderBy('a.CreatedAt', 'DESC')
      .skip(skip)
      .take(take);
    if (action) qb.andWhere('a.Action = :action', { action });
    if (entity) qb.andWhere('a.Entity = :entity', { entity });
    const rows = await qb.getMany();
    res.json(rows);
  } catch (err) {
    console.error('GET /audit-log error:', err);
    res.status(500).json({ message: 'Error interno' });
  }
});

module.exports = router;

