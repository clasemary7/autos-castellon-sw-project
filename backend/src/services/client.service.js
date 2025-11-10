const { dataSource } = require('../db/data-source');

function badRequest(message) { const e = new Error(message || 'Datos inválidos'); e.status = 400; return e; }
function isUuid(v){ return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v); }

function repo(){ return dataSource.getRepository('Client'); }

async function listClients({ q } = {}) {
  if (!q) return repo().find({ order: { CreatedAt: 'DESC' } });
  const qb = repo().createQueryBuilder('c').orderBy('c.CreatedAt','DESC');
  qb.where('LOWER(c.Name) like :q OR LOWER(c.DocId) like :q OR LOWER(c.Email) like :q', { q: `%${String(q).toLowerCase()}%` });
  return qb.getMany();
}

async function getClient(id){ return repo().findOne({ where: { ClientId: id } }); }

async function createClient({ Name, DocId, Phone, Email }){
  if (!Name || String(Name).trim().length < 2) throw badRequest('Nombre requerido');
  const entity = repo().create({ Name: String(Name).trim(), DocId: DocId || null, Phone: Phone || null, Email: Email || null, CreatedAt: new Date().toISOString() });
  return repo().save(entity);
}

async function updateClient(id, { Name, DocId, Phone, Email }){
  if (!isUuid(id)) throw badRequest('Id inválido');
  const c = await getClient(id); if (!c) throw badRequest('Cliente no existe');
  const patch = {};
  if (Name != null) patch.Name = String(Name).trim();
  if (DocId !== undefined) patch.DocId = DocId || null;
  if (Phone !== undefined) patch.Phone = Phone || null;
  if (Email !== undefined) patch.Email = Email || null;
  await repo().update({ ClientId: id }, patch);
  return getClient(id);
}

async function removeClient(id){ if (!isUuid(id)) throw badRequest('Id inválido'); await repo().delete({ ClientId: id }); }

module.exports = { listClients, getClient, createClient, updateClient, removeClient };

