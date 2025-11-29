const { dataSource } = require('../db/data-source');

function badRequest(message) { const e = new Error(message || 'Datos invalidos'); e.status = 400; return e; }
function isUuid(v){ return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v); }

function repo(){ return dataSource.getRepository('Client'); }

function validateFullName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length !== 4) {
    throw badRequest('El nombre debe contener exactamente 2 nombres y 2 apellidos (4 palabras).');
  }
}

async function listClients({ q } = {}) {
  if (!q) return repo().find({ order: { CreatedAt: 'DESC' } });
  const qb = repo().createQueryBuilder('c').orderBy('c.CreatedAt','DESC');
  qb.where('LOWER(c.Name) like :q OR LOWER(c.DocId) like :q OR LOWER(c.Email) like :q', { q: `%${String(q).toLowerCase()}%` });
  return qb.getMany();
}

async function getClient(id){ return repo().findOne({ where: { ClientId: id } }); }

async function createClient({ Name, DocId, Phone, Email, Address, City }){
  if (!Name || String(Name).trim().length < 2) throw badRequest('Nombre requerido');
  validateFullName(Name);
  const entity = repo().create({
    Name: String(Name).trim(),
    DocId: DocId || null,
    Phone: Phone || null,
    Email: Email || null,
    Address: Address || null,
    City: City || null,
    CreatedAt: new Date().toISOString(),
  });
  return repo().save(entity);
}

async function updateClient(id, { Name, DocId, Phone, Email, Address, City }){
  if (!isUuid(id)) throw badRequest('Id invalido');
  const c = await getClient(id); if (!c) throw badRequest('Cliente no existe');
  const patch = {};
  if (Name != null) {
    validateFullName(Name);
    patch.Name = String(Name).trim();
  }
  if (DocId !== undefined) patch.DocId = DocId || null;
  if (Phone !== undefined) patch.Phone = Phone || null;
  if (Email !== undefined) patch.Email = Email || null;
  if (Address !== undefined) patch.Address = Address || null;
  if (City !== undefined) patch.City = City || null;
  await repo().update({ ClientId: id }, patch);
  return getClient(id);
}

async function removeClient(id){ if (!isUuid(id)) throw badRequest('Id invalido'); await repo().delete({ ClientId: id }); }

module.exports = { listClients, getClient, createClient, updateClient, removeClient };
