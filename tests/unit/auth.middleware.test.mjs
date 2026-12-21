// Unit tests for authMiddleware token handling. No database needed.
// Run: node --test tests/unit/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { authMiddleware } from '../../src/middlewares/auth.middleware.js';
import { dotenvConfig } from '../../src/config/env.js';
import { ACCESS_COOKIE, REFRESH_COOKIES } from '../../src/shared/constants/common.js';

const SECRET = dotenvConfig.jwtSecret;
const WS_ID = 'ws_UNITTEST';
const nowSec = () => Math.floor(Date.now() / 1000);

// Signs a token whose iat is `ageSec` seconds in the past, so a freshly issued
// token is always distinguishable from it.
const signToken = (ageSec, expiresIn, payload = { wId: WS_ID, sys: '127.0.0.1' }) =>
    jwt.sign({ ...payload, iat: nowSec() - ageSec }, SECRET, { expiresIn });

function mockRes() {
    return {
        set: {},
        cleared: [],
        cookie(name, value) { this.set[name] = value; },
        clearCookie(name) { this.cleared.push(name); }
    };
}

// Runs the middleware and resolves with the error passed to next(), if any.
function run(req, res) {
    return new Promise((resolve) => authMiddleware(req, res, (err) => resolve(err)));
}

test('valid access token passes without issuing new cookies', async () => {
    const req = { cookies: { [ACCESS_COOKIE]: signToken(0, '15m') }, headers: {} };
    const res = mockRes();

    const err = await run(req, res);

    assert.equal(err, undefined);
    assert.equal(req.workspaceId, WS_ID);
    assert.deepEqual(Object.keys(res.set), []);
});

test('Authorization Bearer header is accepted when no access cookie is present', async () => {
    const req = { cookies: {}, headers: { authorization: `Bearer ${signToken(0, '15m')}` } };

    const err = await run(req, mockRes());

    assert.equal(err, undefined);
    assert.equal(req.workspaceId, WS_ID);
});

test('expired access token + valid refresh token issues a new access token AND rotates the refresh token', async () => {
    const oldRefresh = signToken(3600, '7d'); // issued an hour ago
    const req = {
        cookies: { [ACCESS_COOKIE]: signToken(120, 60), [REFRESH_COOKIES]: oldRefresh },
        headers: {}
    };
    const res = mockRes();

    const err = await run(req, res);

    assert.equal(err, undefined);
    assert.equal(req.workspaceId, WS_ID);

    const newAccess = jwt.verify(res.set[ACCESS_COOKIE], SECRET);
    assert.equal(newAccess.wId, WS_ID, 'refreshed access token keeps the original workspace');

    assert.ok(res.set[REFRESH_COOKIES], 'a new refresh cookie is set');
    assert.notEqual(res.set[REFRESH_COOKIES], oldRefresh);
    const newRefresh = jwt.verify(res.set[REFRESH_COOKIES], SECRET);
    const oldRefreshDecoded = jwt.decode(oldRefresh);
    assert.equal(newRefresh.wId, WS_ID, 'rotated refresh token keeps the original workspace');
    assert.ok(newRefresh.exp > oldRefreshDecoded.exp, 'rotated refresh token expires later (sliding session)');
});

test('missing access token + valid refresh token also refreshes', async () => {
    const req = { cookies: { [REFRESH_COOKIES]: signToken(60, '7d') }, headers: {} };
    const res = mockRes();

    const err = await run(req, res);

    assert.equal(err, undefined);
    assert.ok(res.set[ACCESS_COOKIE]);
    assert.ok(res.set[REFRESH_COOKIES]);
});

test('expired access + expired refresh token returns 401 and clears both cookies', async () => {
    const req = {
        cookies: { [ACCESS_COOKIE]: signToken(120, 60), [REFRESH_COOKIES]: signToken(120, 60) },
        headers: {}
    };
    const res = mockRes();

    const err = await run(req, res);

    assert.equal(err?.statusCode, 401);
    assert.deepEqual(res.cleared.sort(), [ACCESS_COOKIE, REFRESH_COOKIES].sort());
    assert.equal(req.workspaceId, undefined);
});

test('refresh token signed with a different secret is rejected', async () => {
    const forged = jwt.sign({ wId: WS_ID, sys: 'x' }, 'not-the-real-secret', { expiresIn: '7d' });
    const req = { cookies: { [REFRESH_COOKIES]: forged }, headers: {} };

    const err = await run(req, mockRes());

    assert.equal(err?.statusCode, 401);
    assert.equal(req.workspaceId, undefined);
});

test('no tokens at all returns 401', async () => {
    const err = await run({ cookies: {}, headers: {} }, mockRes());
    assert.equal(err?.statusCode, 401);
});
