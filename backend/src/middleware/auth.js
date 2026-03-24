const jwt = require('jsonwebtoken');
const { findUserById } = require('../services/auth.service');

const OWNER_ROLE = 'Due\u00f1o';
const OWNER_ROLE_ALIASES = new Set([
  OWNER_ROLE.toLowerCase(),
  'duea\u00f1o',
  'duea\ufffdo',
  'dueno',
]);

function normalizeRole(role) {
  if (!role) return '';
  const value = typeof role === 'string' ? role.normalize('NFC') : String(role);
  const lower = value.toLowerCase();
  if (OWNER_ROLE_ALIASES.has(lower)) return OWNER_ROLE;
  return value;
}

async function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'No autorizado' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'your_jwt_secret_key');
    const user = await findUserById(payload.id);
    if (!user) return res.status(401).json({ message: 'No autorizado' });
    if (user.IsActive === false) return res.status(403).json({ message: 'Usuario deshabilitado' });
    req.user = {
      id: user.UserId,
      role: user.role?.Name || payload.role,
      username: user.Username,
    };
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Token inv\u00e1lido' });
  }
}

function requireRole(...roles) {
  const normalizedRoles = roles.map(normalizeRole);
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'No autorizado' });
    const userRole = normalizeRole(req.user.role);
    if (!normalizedRoles.includes(userRole)) return res.status(403).json({ message: 'Prohibido' });
    next();
  };
}

module.exports = { authenticateJWT, requireRole };
