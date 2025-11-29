const express = require('express');
const { requireRole } = require('../middleware/auth');
const { listClients, getClient, createClient, updateClient, removeClient } = require('../services/client.service');
const { logAction } = require('../services/audit.service');

const router = express.Router();

router.get('/', async (req, res) => {
  try { const items = await listClients({ q: req.query.q }); res.json(items); }
  catch(err){ console.error('GET /clients error:', err); res.status(500).json({ message: 'Error interno' }); }
});

router.get('/:id', async (req, res) => {
  try { const c = await getClient(req.params.id); if(!c) return res.status(404).json({ message: 'No encontrado' }); res.json(c); }
  catch(err){ console.error('GET /clients/:id error:', err); res.status(500).json({ message: 'Error interno' }); }
});

// Crear/actualizar: Due\u00f1o o Vendedor o Contador
router.post('/', requireRole('Due\u00f1o','Vendedor','Contador'), async (req, res) => {
  try {
    const c = await createClient(req.body);
    await logAction({ userId: req.user?.id, action: 'CREATE', entity: 'Client', entityId: c.ClientId, dataAfter: c, ip: req.ip });
    res.status(201).json(c);
  }
  catch(err){ res.status(err.status||400).json({ message: err.message || 'Datos invA�lidos' }); }
});

router.put('/:id', requireRole('Due\u00f1o','Vendedor','Contador'), async (req, res) => {
  try {
    const before = await getClient(req.params.id);
    const c = await updateClient(req.params.id, req.body);
    await logAction({ userId: req.user?.id, action: 'UPDATE', entity: 'Client', entityId: req.params.id, dataBefore: before, dataAfter: c, ip: req.ip });
    res.json(c);
  }
  catch(err){ res.status(err.status||400).json({ message: err.message || 'Datos invA�lidos' }); }
});

router.delete('/:id', requireRole('Due\u00f1o'), async (req, res) => {
  try {
    const before = await getClient(req.params.id);
    await removeClient(req.params.id);
    await logAction({ userId: req.user?.id, action: 'DELETE', entity: 'Client', entityId: req.params.id, dataBefore: before, ip: req.ip });
    res.status(204).end();
  }
  catch(err){ res.status(err.status||500).json({ message: err.message || 'Error interno' }); }
});

module.exports = router;

