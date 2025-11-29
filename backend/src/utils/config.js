const REQUIRED_ENV_ERROR = 'Environment variable is required';

function requireEnv(name, message = REQUIRED_ENV_ERROR) {
  const value = process.env[name];
  if (value === undefined || value === null || value === '') {
    const errorMessage = message === REQUIRED_ENV_ERROR ? `Missing environment variable: ${name}` : message;
    const error = new Error(errorMessage);
    error.code = 'MISSING_ENV';
    throw error;
  }
  return value;
}

function normalizeOrigin(origin) {
  const trimmed = String(origin || '').trim();
  if (!trimmed) return '';
  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

function parseAllowedOrigins(input, fallback = 'http://localhost:3000') {
  const source = input === undefined || input === null || input === '' ? fallback : input;
  return String(source || '')
    .split(',')
    .map((origin) => normalizeOrigin(origin))
    .filter((origin) => origin.length);
}

module.exports = { requireEnv, parseAllowedOrigins, normalizeOrigin };
