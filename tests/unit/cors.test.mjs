// Unit tests for the ALLOWED_ORIGIN CORS allowlist. No database needed.
// Run: node --test tests/unit/
//
// The env vars must be set before the app is imported: env.js reads them once at
// load time, and dotenv never overrides variables that are already set.
process.env.ALLOWED_ORIGIN = 'http://allowed.test, http://also-allowed.test';
delete process.env.allowedOrigin;

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const { default: app } = await import('../../src/app.js');

let server;
let baseUrl;

before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => {
    server.closeAllConnections(); // drop fetch keep-alive sockets so close() returns promptly
    server.close(resolve);
}));

test('an origin in ALLOWED_ORIGIN is allowed, with credentials', async () => {
    const res = await fetch(`${baseUrl}/health`, { headers: { Origin: 'http://allowed.test' } });

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://allowed.test');
    assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
});

test('every comma-separated entry is honoured (whitespace trimmed)', async () => {
    const res = await fetch(`${baseUrl}/health`, { headers: { Origin: 'http://also-allowed.test' } });

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://also-allowed.test');
});

test('an origin not in ALLOWED_ORIGIN is rejected', async () => {
    const res = await fetch(`${baseUrl}/health`, { headers: { Origin: 'http://evil.test' } });

    assert.ok(res.status >= 400, `expected an error status, got ${res.status}`);
    assert.equal(res.headers.get('access-control-allow-origin'), null);
});

test('preflight from an allowed origin succeeds', async () => {
    const res = await fetch(`${baseUrl}/api/v1/projects`, {
        method: 'OPTIONS',
        headers: {
            Origin: 'http://allowed.test',
            'Access-Control-Request-Method': 'PATCH',
            'Access-Control-Request-Headers': 'content-type'
        }
    });

    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://allowed.test');
    assert.match(res.headers.get('access-control-allow-methods') ?? '', /PATCH/);
});

test('requests without an Origin header (curl, server-to-server) are allowed', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
});

test('legacy allowedOrigin is used when ALLOWED_ORIGIN is unset', async () => {
    const saved = process.env.ALLOWED_ORIGIN;
    // Empty rather than deleted: the fresh env.js re-runs dotenv, which would otherwise
    // reload ALLOWED_ORIGIN from .env (dotenv never overrides keys that already exist).
    process.env.ALLOWED_ORIGIN = '';
    process.env.allowedOrigin = 'http://legacy.test';
    try {
        // Query string forces a fresh module instance that re-reads process.env.
        const { dotenvConfig } = await import('../../src/config/env.js?legacy');
        assert.equal(dotenvConfig.allowedOrigin, 'http://legacy.test');
    } finally {
        process.env.ALLOWED_ORIGIN = saved;
        delete process.env.allowedOrigin;
    }
});

test('ALLOWED_ORIGIN takes precedence over legacy allowedOrigin', async () => {
    process.env.allowedOrigin = 'http://legacy.test';
    try {
        const { dotenvConfig } = await import('../../src/config/env.js?precedence');
        assert.equal(dotenvConfig.allowedOrigin, process.env.ALLOWED_ORIGIN);
    } finally {
        delete process.env.allowedOrigin;
    }
});
