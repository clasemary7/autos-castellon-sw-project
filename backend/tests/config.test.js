const test = require('node:test');
const assert = require('node:assert/strict');
const { requireEnv, parseAllowedOrigins } = require('../src/utils/config');

test('requireEnv returns the string value when present', () => {
  process.env.TEST_ENV_VALUE = 'hello';
  assert.equal(requireEnv('TEST_ENV_VALUE'), 'hello');
});

test('requireEnv throws a helpful error when missing', () => {
  delete process.env.TEST_ENV_MISSING;
  assert.throws(() => requireEnv('TEST_ENV_MISSING'), /Missing environment variable: TEST_ENV_MISSING/);
});

test('parseAllowedOrigins splits comma separated values and trims whitespace', () => {
  const result = parseAllowedOrigins(' https://example.com , http://localhost:5173 ');
  assert.deepEqual(result, ['https://example.com', 'http://localhost:5173']);
});

test('parseAllowedOrigins falls back to provided default when empty', () => {
  const result = parseAllowedOrigins('', 'http://localhost:3000');
  assert.deepEqual(result, ['http://localhost:3000']);
});

test('parseAllowedOrigins preserves wildcard token', () => {
  const result = parseAllowedOrigins('*,http://localhost:5173');
  assert.deepEqual(result, ['*', 'http://localhost:5173']);
});
