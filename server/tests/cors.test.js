import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ORIGINS,
  isOriginAllowed,
  normalizeOrigin,
  parseCorsOrigins,
} from '../src/config/env.js';
import { createApp } from '../src/app.js';

test('normalizeOrigin trims whitespace, quotes, and trailing slashes', () => {
  assert.equal(normalizeOrigin(' "https://example.vercel.app/" '), 'https://example.vercel.app');
  assert.equal(normalizeOrigin('http://localhost:5173///'), 'http://localhost:5173');
});

test('parseCorsOrigins normalizes entries, deduplicates, and falls back to defaults', () => {
  assert.deepEqual(parseCorsOrigins(''), DEFAULT_ORIGINS);
  assert.deepEqual(parseCorsOrigins('   '), DEFAULT_ORIGINS);
  assert.deepEqual(
    parseCorsOrigins('https://example.vercel.app/, http://localhost:5173, https://example.vercel.app'),
    ['https://example.vercel.app', 'http://localhost:5173']
  );
});

test('isOriginAllowed handles exact matches, trailing slashes, and wildcard subdomains safely', () => {
  const allowList = ['https://app.example.com', 'https://app-*.vercel.app'];

  assert.equal(isOriginAllowed(undefined, allowList), true);
  assert.equal(isOriginAllowed('https://app.example.com', allowList), true);
  assert.equal(isOriginAllowed('https://app.example.com/', allowList), true);
  assert.equal(isOriginAllowed('https://app-git-main-demo.vercel.app', allowList), true);

  assert.equal(isOriginAllowed('https://evil.com', allowList), false);
  assert.equal(isOriginAllowed('https://app-demo.vercel.app.evil.com', allowList), false);
  assert.equal(isOriginAllowed('https://other.vercel.app', allowList), false);
});

test('Express app allows preflight and GET /api/health for allowed origins and blocks disallowed origins', async (t) => {
  const app = createApp({
    corsOrigins: ['https://example-frontend.vercel.app/', 'https://example-*.vercel.app'],
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  // Allowed preflight with X-Device-Id
  const preflightOk = await fetch(`${baseUrl}/api/health`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://example-frontend.vercel.app',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'content-type,x-device-id',
    },
  });
  assert.equal(preflightOk.status, 204);
  assert.equal(
    preflightOk.headers.get('access-control-allow-origin'),
    'https://example-frontend.vercel.app'
  );
  assert.match(preflightOk.headers.get('access-control-allow-headers') || '', /X-Device-Id/i);

  // Allowed wildcard preview origin on GET /api/health
  const getOk = await fetch(`${baseUrl}/api/health`, {
    headers: {
      Origin: 'https://example-git-main.vercel.app',
      'X-Device-Id': '550e8400-e29b-41d4-a716-446655440000',
    },
  });
  assert.equal(getOk.status, 200);
  assert.equal(
    getOk.headers.get('access-control-allow-origin'),
    'https://example-git-main.vercel.app'
  );
  const healthBody = await getOk.json();
  assert.equal(healthBody.ok, true);

  // Disallowed origin preflight rejected with 403 CORS_FORBIDDEN
  const preflightBlocked = await fetch(`${baseUrl}/api/health`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://unauthorized.example.com',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'content-type,x-device-id',
    },
  });
  assert.equal(preflightBlocked.status, 403);
  assert.equal(preflightBlocked.headers.get('access-control-allow-origin'), null);
  const blockedBody = await preflightBlocked.json();
  assert.equal(blockedBody.error.code, 'CORS_FORBIDDEN');
});
