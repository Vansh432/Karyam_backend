import 'dotenv/config';
import { spawn } from 'child_process';
import dns from 'dns';
import fs from 'fs';
import http from 'http';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { dotenvConfig } from '../src/config/env.js';
import { Project } from '../src/modules/project/project.model.js';
import { Workspace } from '../src/modules/workspace/workspace.model.js';
import { Page } from '../src/modules/page/page.model.js';
import { Task } from '../src/modules/task/task.model.js';
import { TodayTask } from '../src/modules/today/today.model.js';
import { Feedback } from '../src/modules/feedback/feedback.model.js';

const MONGOD_PATH = process.env.MONGOD_PATH || '';
const DB_PATH = process.env.MONGO_DB_PATH || '';
const MONGO_PORT = process.env.MONGO_PORT || 27017;
const DB_NAME = process.env.TEST_DB_NAME || 'karyam_test';

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function isLocalMongoUri(uri) {
    return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/i.test(uri);
}

async function connectDatabase() {
    const configuredUri = (process.env.TEST_DB_URL || process.env.DB_URL || process.env.MONGODB_URI || '').trim();
    const localUri = `mongodb://127.0.0.1:${MONGO_PORT}`;

    // Fix Windows Node.js c-ares SRV lookup issue when dns.getServers() defaults to 127.0.0.1
    const dnsServers = dns.getServers();
    if (dnsServers.length === 1 && dnsServers[0] === '127.0.0.1') {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
    }

    // 1. Remote / Atlas MongoDB URI from .env or CI/CD secrets
    if (configuredUri && !isLocalMongoUri(configuredUri)) {
        console.log(`\n[Step 1] Connecting to configured MongoDB Atlas / remote URI (test db: ${DB_NAME})...`);
        await mongoose.connect(configuredUri, {
            dbName: DB_NAME,
            serverSelectionTimeoutMS: 10000
        });
        console.log('✓ Connected to MongoDB database:', DB_NAME);
        return null;
    }

    // 2. Try already-running local / CI service MongoDB first
    const targetLocalUri = configuredUri || localUri;
    console.log(`\n[Step 1] Attempting connection to local MongoDB (test db: ${DB_NAME})...`);
    try {
        await mongoose.connect(targetLocalUri, {
            dbName: DB_NAME,
            serverSelectionTimeoutMS: 2000
        });
        console.log('✓ Connected to running MongoDB database:', DB_NAME);
        return null;
    } catch {
        // Not already running; fall through to optional local mongod spawn if configured
    }

    // 3. Optional fallback: spawn local mongod binary only if MONGOD_PATH & DB_PATH are provided
    const canSpawnMongod = Boolean(MONGOD_PATH && DB_PATH && fs.existsSync(MONGOD_PATH));
    if (!canSpawnMongod) {
        throw new Error(
            'Could not connect to MongoDB. Set DB_URL (or TEST_DB_URL) in .env / CI secrets, or ensure a local MongoDB instance is running.'
        );
    }

    console.log('[Step 1] Launching local mongod instance...');
    const mongod = spawn(MONGOD_PATH, [
        '--dbpath', DB_PATH,
        '--port', String(MONGO_PORT),
        '--bind_ip', '127.0.0.1'
    ]);

    mongod.stdout.on('data', (d) => process.stdout.write(`[mongod] ${d}`));
    mongod.stderr.on('data', (d) => process.stderr.write(`[mongod err] ${d}`));
    mongod.on('error', (err) => {
        console.error(`[mongod spawn error] ${err.message}`);
    });
    mongod.on('exit', (code) => {
        if (code !== 0 && code !== null) {
            console.error(`mongod exited with code ${code}`);
        }
    });

    for (let i = 0; i < 30; i++) {
        await delay(500);
        try {
            await mongoose.connect(targetLocalUri, {
                dbName: DB_NAME,
                serverSelectionTimeoutMS: 2000
            });
            console.log('✓ Connected to MongoDB database:', DB_NAME);
            return mongod;
        } catch (e) {
            console.log(`Connection attempt ${i + 1} failed: ${e.message}`);
        }
    }

    mongod.kill('SIGTERM');
    throw new Error('Failed to connect to local mongod');
}

function parseCookies(res) {
    const rawCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    const cookieObj = {};
    for (const raw of rawCookies) {
        const parts = raw.split(';')[0].split('=');
        if (parts.length >= 2) {
            cookieObj[parts[0].trim()] = parts.slice(1).join('=').trim();
        }
    }
    return cookieObj;
}

function toCookieHeader(cookieObj) {
    return Object.entries(cookieObj)
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
}

async function main() {
    console.log('===============================================================');
    console.log('  STARTING INTEGRATION, API & MULTI-TENANT TEST SUITE');
    console.log('===============================================================');

    // 1. Connect to MongoDB (Atlas/CI URI or local mongod fallback)
    const mongod = await connectDatabase();

    // Clean isolated test database collections
    await TodayTask.deleteMany({});
    await Feedback.deleteMany({});
    await Task.deleteMany({});
    await Page.deleteMany({});
    await Project.deleteMany({});
    await Workspace.deleteMany({});

    // 2. Start Express app on dynamic ephemeral port
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;
    console.log(`\n[Step 2] Express app listening on: ${baseUrl}`);

    let passedTests = 0;
    let failedTests = 0;

    function assert(condition, message) {
        if (condition) {
            console.log(`  ✓ PASS: ${message}`);
            passedTests++;
        } else {
            console.error(`  ✗ FAIL: ${message}`);
            failedTests++;
        }
    }

    try {
        console.log('\n[Step 3] EXECUTING TEST CASES:\n');

        // CASE 1: Health check
        console.log('--- 1. System Health ---');
        const healthRes = await fetch(`${baseUrl}/health`);
        const healthJson = await healthRes.json();
        assert(healthRes.status === 200 && healthJson.status === true, 'Health check returns 200 with status: true');

        // CASE 2: Create Workspace 1
        console.log('\n--- 2. Workspace 1 Creation & Token Issue ---');
        const ws1Res = await fetch(`${baseUrl}/api/v1/workspace/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ systemDetails: { ipAddress: '127.0.0.1', origin: 'http://localhost:5173' } })
        });
        const ws1Json = await ws1Res.json();
        const ws1Cookies = parseCookies(ws1Res);
        const ws1Id = ws1Json.data?.workspaceId;
        assert(ws1Res.status === 201, `Workspace 1 created (HTTP 201, ID: ${ws1Id})`);
        assert(Boolean(ws1Cookies['accessA1']), 'HTTP-Only accessA1 cookie set');
        assert(Boolean(ws1Cookies['refreshA1']), 'HTTP-Only refreshA1 cookie set');

        // CASE 3: Dynamic Project Creation
        console.log('\n--- 3. Dynamic Project Creation ---');
        const createProjRes = await fetch(`${baseUrl}/api/v1/projects`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(ws1Cookies)
            },
            body: JSON.stringify({
                name: 'Mining App',
                description: 'Decentralized mining analytics dashboard',
                color: '#4263eb',
                icon: 'pickaxe'
            })
        });
        const createProjJson = await createProjRes.json();
        const createdProj = createProjJson.data;
        assert(createProjRes.status === 201, 'Project created with HTTP 201');
        assert(createdProj?.name === 'Mining App', 'Project name is "Mining App"');
        assert(createdProj?.color === '#4263eb', 'Project color is #4263eb');
        assert(createdProj?.description === 'Decentralized mining analytics dashboard', 'Project description matches');
        assert(Boolean(createdProj?.id), `Project generated unique ID: ${createdProj?.id}`);

        // CASE 4: Validation on Missing Name
        console.log('\n--- 4. Input Validation (Missing Name) ---');
        const badCreateRes = await fetch(`${baseUrl}/api/v1/projects`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(ws1Cookies)
            },
            body: JSON.stringify({ description: 'No name provided' })
        });
        assert(badCreateRes.status === 400, 'Rejects creation without project name (HTTP 400)');

        // CASE 5: List Projects for Workspace
        console.log('\n--- 5. Dynamic Project Listing ---');
        const listRes = await fetch(`${baseUrl}/api/v1/projects`, {
            headers: { 'Cookie': toCookieHeader(ws1Cookies) }
        });
        const listJson = await listRes.json();
        assert(listRes.status === 200, 'GET /projects returns HTTP 200');
        assert(Array.isArray(listJson.data) && listJson.data.length === 1, 'Returns array containing 1 project');
        assert(listJson.data[0]?.id === createdProj.id, 'Listed project ID matches created ID');

        // CASE 6: Get Project by ID
        console.log('\n--- 6. Get Project by ID ---');
        const getByIdRes = await fetch(`${baseUrl}/api/v1/projects/${createdProj.id}`, {
            headers: { 'Cookie': toCookieHeader(ws1Cookies) }
        });
        const getByIdJson = await getByIdRes.json();
        assert(getByIdRes.status === 200, 'GET /projects/:id returns HTTP 200');
        assert(getByIdJson.data?.id === createdProj.id, 'Fetched project ID matches');
        assert(getByIdJson.data?.name === 'Mining App', 'Fetched project name matches');

        // CASE 7: Invalid ObjectId format
        console.log('\n--- 7. Invalid ObjectId Rejection ---');
        const invalidIdRes = await fetch(`${baseUrl}/api/v1/projects/invalid-id-xyz`, {
            headers: { 'Cookie': toCookieHeader(ws1Cookies) }
        });
        assert(invalidIdRes.status === 400, 'Invalid ObjectId format returns HTTP 400');

        // CASE 8: Non-existent ObjectId
        console.log('\n--- 8. Non-Existent Project Handling ---');
        const notFoundRes = await fetch(`${baseUrl}/api/v1/projects/507f1f77bcf86cd799439011`, {
            headers: { 'Cookie': toCookieHeader(ws1Cookies) }
        });
        assert(notFoundRes.status === 404, 'Non-existent project returns HTTP 404');

        // CASE 9: Dynamic Project Update / Renaming
        console.log('\n--- 9. Dynamic Project Updation / Renaming ---');
        const updateRes = await fetch(`${baseUrl}/api/v1/projects/${createdProj.id}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(ws1Cookies)
            },
            body: JSON.stringify({
                name: 'Mining App Pro',
                description: 'Upgraded cloud mining suite'
            })
        });
        const updateJson = await updateRes.json();
        assert(updateRes.status === 200, 'PATCH /projects/:id returns HTTP 200');
        assert(updateJson.data?.name === 'Mining App Pro', 'Project name successfully updated to "Mining App Pro"');
        assert(updateJson.data?.description === 'Upgraded cloud mining suite', 'Project description updated');

        // CASE 10: Toggle Archive State
        console.log('\n--- 10. Project Archiving ---');
        const archiveRes = await fetch(`${baseUrl}/api/v1/projects/${createdProj.id}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(ws1Cookies)
            },
            body: JSON.stringify({ isArchived: true })
        });
        const archiveJson = await archiveRes.json();
        assert(archiveRes.status === 200, 'Archive toggle returns HTTP 200');
        assert(archiveJson.data?.isArchived === true, 'Project is marked isArchived: true');

        // CASE 11: Toggle Star State
        console.log('\n--- 11. Project Star Toggle ---');
        const starRes = await fetch(`${baseUrl}/api/v1/projects/${createdProj.id}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(ws1Cookies)
            },
            body: JSON.stringify({ isStarred: true })
        });
        const starJson = await starRes.json();
        assert(starRes.status === 200, 'Star toggle returns HTTP 200');
        assert(starJson.data?.isStarred === true, 'Project is marked isStarred: true');

        // CASE 11.1: Add Multiple Pages to Project
        console.log('\n--- 11.1 Adding Multiple Pages to Project ---');
        const page1Res = await fetch(`${baseUrl}/api/v1/pages`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(ws1Cookies)
            },
            body: JSON.stringify({
                projectId: createdProj.id,
                title: 'System Architecture',
                content: '<p>Initial architecture diagram and specs.</p>'
            })
        });
        const page1Json = await page1Res.json();
        const createdPage1 = page1Json.data;
        assert(page1Res.status === 201, 'Page 1 ("System Architecture") created with HTTP 201');
        assert(createdPage1?.title === 'System Architecture', 'Page 1 title matches');
        assert(createdPage1?.order === 0, 'Page 1 has initial order 0');

        const page2Res = await fetch(`${baseUrl}/api/v1/projects/${createdProj.id}/pages`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(ws1Cookies)
            },
            body: JSON.stringify({
                title: 'API Specifications',
                content: '<p>REST endpoints reference.</p>'
            })
        });
        const page2Json = await page2Res.json();
        const createdPage2 = page2Json.data;
        assert(page2Res.status === 201, 'Page 2 ("API Specifications") created via nested route with HTTP 201');
        assert(createdPage2?.title === 'API Specifications', 'Page 2 title matches');
        assert(createdPage2?.order === 1, 'Page 2 has incremental order 1');

        const page3Res = await fetch(`${baseUrl}/api/v1/pages`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(ws1Cookies)
            },
            body: JSON.stringify({
                projectId: createdProj.id,
                title: 'Deployment & CI/CD',
                content: '<p>Docker and Kubernetes notes.</p>'
            })
        });
        const page3Json = await page3Res.json();
        const createdPage3 = page3Json.data;
        assert(page3Res.status === 201, 'Page 3 ("Deployment & CI/CD") created with HTTP 201');
        assert(createdPage3?.order === 2, 'Page 3 has incremental order 2');

        // CASE 11.2: List Multiple Pages in Project
        console.log('\n--- 11.2 Listing Multiple Pages in Project ---');
        const listPagesRes = await fetch(`${baseUrl}/api/v1/projects/${createdProj.id}/pages`, {
            headers: { 'Cookie': toCookieHeader(ws1Cookies) }
        });
        const listPagesJson = await listPagesRes.json();
        assert(listPagesRes.status === 200, 'GET /projects/:projectId/pages returns HTTP 200');
        assert(Array.isArray(listPagesJson.data) && listPagesJson.data.length === 3, 'Returns all 3 pages created for project');
        assert(listPagesJson.data[0].id === createdPage1.id, 'Page 1 correctly positioned at index 0');
        assert(listPagesJson.data[1].id === createdPage2.id, 'Page 2 correctly positioned at index 1');
        assert(listPagesJson.data[2].id === createdPage3.id, 'Page 3 correctly positioned at index 2');

        // CASE 11.3: Update Page Content Dynamically
        console.log('\n--- 11.3 Dynamic Page Content Update ---');
        const updatePageRes = await fetch(`${baseUrl}/api/v1/pages/${createdPage1.id}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(ws1Cookies)
            },
            body: JSON.stringify({
                content: '<h2>Updated Architecture</h2><p>Microservices with Node.js and MongoDB</p>'
            })
        });
        const updatePageJson = await updatePageRes.json();
        assert(updatePageRes.status === 200, 'PATCH /pages/:id returns HTTP 200');
        assert(updatePageJson.data?.content.includes('Microservices with Node.js'), 'Page content updated successfully');

        // CASE 12: Create Workspace 2 for Multi-Tenant Testing
        console.log('\n--- 12. Workspace 2 Creation (Multi-Tenancy) ---');
        const ws2Res = await fetch(`${baseUrl}/api/v1/workspace/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ systemDetails: { ipAddress: '127.0.0.2', origin: 'http://localhost:5173' } })
        });
        const ws2Json = await ws2Res.json();
        const ws2Cookies = parseCookies(ws2Res);
        const ws2Id = ws2Json.data?.workspaceId;
        assert(ws2Res.status === 201 && ws2Id !== ws1Id, `Workspace 2 created with unique workspaceId: ${ws2Id}`);

        // CASE 13: IDOR Prevention: Workspace 2 tries to GET Workspace 1's project
        console.log('\n--- 13. IDOR Prevention: GET unauthorized project ---');
        const idorGetRes = await fetch(`${baseUrl}/api/v1/projects/${createdProj.id}`, {
            headers: { 'Cookie': toCookieHeader(ws2Cookies) }
        });
        assert(idorGetRes.status === 404, 'Workspace 2 cannot view Workspace 1 project (HTTP 404 isolated)');

        // CASE 14: IDOR Prevention: Workspace 2 tries to PATCH Workspace 1's project
        console.log('\n--- 14. IDOR Prevention: PATCH unauthorized project ---');
        const idorPatchRes = await fetch(`${baseUrl}/api/v1/projects/${createdProj.id}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(ws2Cookies)
            },
            body: JSON.stringify({ name: 'Malicious Rename' })
        });
        assert(idorPatchRes.status === 404, 'Workspace 2 cannot update Workspace 1 project (HTTP 404 isolated)');

        // CASE 15: IDOR Prevention: Workspace 2 tries to DELETE Workspace 1's project
        console.log('\n--- 15. IDOR Prevention: DELETE unauthorized project ---');
        const idorDeleteRes = await fetch(`${baseUrl}/api/v1/projects/${createdProj.id}`, {
            method: 'DELETE',
            headers: { 'Cookie': toCookieHeader(ws2Cookies) }
        });
        assert(idorDeleteRes.status === 404, 'Workspace 2 cannot delete Workspace 1 project (HTTP 404 isolated)');

        // CASE 15.1: IDOR Prevention: Workspace 2 tries to access Workspace 1's Page
        console.log('\n--- 15.1 IDOR Prevention on Pages ---');
        const idorGetPageRes = await fetch(`${baseUrl}/api/v1/pages/${createdPage1.id}`, {
            headers: { 'Cookie': toCookieHeader(ws2Cookies) }
        });
        assert(idorGetPageRes.status === 404, 'Workspace 2 cannot view Workspace 1 page (HTTP 404 isolated)');

        const idorPatchPageRes = await fetch(`${baseUrl}/api/v1/pages/${createdPage1.id}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(ws2Cookies)
            },
            body: JSON.stringify({ title: 'Hacked Page Title' })
        });
        assert(idorPatchPageRes.status === 404, 'Workspace 2 cannot update Workspace 1 page (HTTP 404 isolated)');

        const idorDeletePageRes = await fetch(`${baseUrl}/api/v1/pages/${createdPage1.id}`, {
            method: 'DELETE',
            headers: { 'Cookie': toCookieHeader(ws2Cookies) }
        });
        assert(idorDeletePageRes.status === 404, 'Workspace 2 cannot delete Workspace 1 page (HTTP 404 isolated)');

        // CASE 15.2: Dynamic Page Deletion by Owner
        console.log('\n--- 15.2 Dynamic Page Soft Delete by Owner ---');
        const deletePageRes = await fetch(`${baseUrl}/api/v1/pages/${createdPage2.id}`, {
            method: 'DELETE',
            headers: { 'Cookie': toCookieHeader(ws1Cookies) }
        });
        assert(deletePageRes.status === 200, 'DELETE /pages/:id returns HTTP 200');

        const remainingPagesRes = await fetch(`${baseUrl}/api/v1/projects/${createdProj.id}/pages`, {
            headers: { 'Cookie': toCookieHeader(ws1Cookies) }
        });
        const remainingPagesJson = await remainingPagesRes.json();
        assert(remainingPagesJson.data.length === 2, 'Remaining active pages count is now 2');
        assert(!remainingPagesJson.data.some(p => p.id === createdPage2.id), 'Deleted page is excluded from listing');

        // Direct DB verification
        const dbPage = await Page.findById(createdPage2.id);
        assert(dbPage.isDelete === true, 'Deleted page is soft-deleted in database (isDelete: true)');

        // CASE 16: Dynamic Project Deletion from Owner Workspace
        console.log('\n--- 16. Dynamic Project Deletion ---');
        const deleteRes = await fetch(`${baseUrl}/api/v1/projects/${createdProj.id}`, {
            method: 'DELETE',
            headers: { 'Cookie': toCookieHeader(ws1Cookies) }
        });
        assert(deleteRes.status === 200, 'Owner DELETE /projects/:id returns HTTP 200');

        // CASE 17: Post-Deletion Verification
        console.log('\n--- 17. Post-Deletion Active Query Exclusion ---');
        const postDeleteListRes = await fetch(`${baseUrl}/api/v1/projects`, {
            headers: { 'Cookie': toCookieHeader(ws1Cookies) }
        });
        const postDeleteListJson = await postDeleteListRes.json();
        assert(postDeleteListJson.data.length === 0, 'Deleted project excluded from GET /projects');

        const postDeleteGetRes = await fetch(`${baseUrl}/api/v1/projects/${createdProj.id}`, {
            headers: { 'Cookie': toCookieHeader(ws1Cookies) }
        });
        assert(postDeleteGetRes.status === 404, 'Direct GET on deleted project returns HTTP 404');

        // CASE 18: Database Soft-Delete Verification
        console.log('\n--- 18. Database Soft-Delete Invariant ---');
        const dbDoc = await Project.findById(createdProj.id);
        assert(dbDoc !== null, 'Project record preserved in database (not hard deleted)');
        assert(dbDoc.isDelete === true, 'Project record has isDelete: true in database');

        // CASE 19: Refresh Token Workspace Retention
        console.log('\n--- 19. Token Refresh Retains Original Workspace ID ---');
        const refreshReqRes = await fetch(`${baseUrl}/api/v1/projects`, {
            headers: {
                'Cookie': `refreshA1=${ws1Cookies['refreshA1']}`
            }
        });
        const refreshedCookies = parseCookies(refreshReqRes);
        assert(refreshReqRes.status === 200, 'Auto-refreshed request succeeds with HTTP 200');
        assert(Boolean(refreshedCookies['accessA1']), 'Fresh accessA1 cookie set in response');

        const verifyWsRes = await fetch(`${baseUrl}/api/v1/workspace`, {
            headers: {
                'Cookie': `accessA1=${refreshedCookies['accessA1']}`
            }
        });
        const verifyWsJson = await verifyWsRes.json();
        assert(verifyWsJson.data?.workspaceId === ws1Id, `Refreshed token strictly preserved original workspaceId: ${verifyWsJson.data?.workspaceId} === ${ws1Id}`);

        // CASE 19.1: POST /workspace/refresh rotates the refresh token (sliding session)
        console.log('\n--- 19.1 Refresh Endpoint Rotates Refresh Token ---');
        // Backdate the old refresh token so the rotated one is always distinguishable from it,
        // even when both are signed within the same second.
        const oldRefreshToken = jwt.sign(
            { wId: ws1Id, sys: '127.0.0.1', iat: Math.floor(Date.now() / 1000) - 3600 },
            dotenvConfig.jwtSecret,
            { expiresIn: dotenvConfig.refreshExpiresIn }
        );
        const refreshEndpointRes = await fetch(`${baseUrl}/api/v1/workspace/refresh`, {
            method: 'POST',
            headers: { 'Cookie': `refreshA1=${oldRefreshToken}` }
        });
        const refreshEndpointJson = await refreshEndpointRes.json();
        const refreshEndpointCookies = parseCookies(refreshEndpointRes);
        assert(refreshEndpointRes.status === 200, 'POST /workspace/refresh returns HTTP 200');
        assert(refreshEndpointJson.data?.workspaceId === ws1Id, 'Refresh endpoint returns the original workspace');
        assert(Boolean(refreshEndpointCookies['accessA1']), 'Refresh endpoint sets a fresh accessA1 cookie');
        const rotatedRefresh = refreshEndpointCookies['refreshA1'];
        assert(Boolean(rotatedRefresh) && rotatedRefresh !== oldRefreshToken, 'Refresh endpoint rotates refreshA1 to a new token');
        assert(
            Boolean(rotatedRefresh) && jwt.decode(rotatedRefresh).exp > jwt.decode(oldRefreshToken).exp,
            'Rotated refresh token expires later than the old one'
        );

        // The rotated token on its own must be enough to keep the session going
        const rotatedOnlyRes = await fetch(`${baseUrl}/api/v1/projects`, {
            headers: { 'Cookie': `refreshA1=${rotatedRefresh}` }
        });
        assert(rotatedOnlyRes.status === 200, 'Rotated refresh token alone authenticates a request');

        // CASE 19.2: Auto-refresh inside authMiddleware also rotates the refresh token
        console.log('\n--- 19.2 Middleware Auto-Refresh Rotates Refresh Token ---');
        const mwRefreshRes = await fetch(`${baseUrl}/api/v1/projects`, {
            headers: { 'Cookie': `refreshA1=${oldRefreshToken}` }
        });
        const mwRefreshCookies = parseCookies(mwRefreshRes);
        assert(mwRefreshRes.status === 200, 'Auto-refreshed request succeeds with HTTP 200');
        assert(
            Boolean(mwRefreshCookies['refreshA1']) && mwRefreshCookies['refreshA1'] !== oldRefreshToken,
            'Middleware auto-refresh sets a rotated refreshA1 cookie'
        );

        // CASE 19.3: Expired refresh token is rejected and cookies are cleared
        console.log('\n--- 19.3 Expired Refresh Token Rejected ---');
        const expiredRefresh = jwt.sign(
            { wId: ws1Id, sys: '127.0.0.1', iat: Math.floor(Date.now() / 1000) - 120 },
            dotenvConfig.jwtSecret,
            { expiresIn: 60 }
        );
        const expiredEndpointRes = await fetch(`${baseUrl}/api/v1/workspace/refresh`, {
            method: 'POST',
            headers: { 'Cookie': `refreshA1=${expiredRefresh}` }
        });
        assert(expiredEndpointRes.status === 401, 'POST /workspace/refresh with expired refresh token returns HTTP 401');
        const clearedCookieHeaders = expiredEndpointRes.headers.getSetCookie();
        assert(
            clearedCookieHeaders.some(c => c.startsWith('refreshA1=;')) && clearedCookieHeaders.some(c => c.startsWith('accessA1=;')),
            'Expired refresh clears both auth cookies'
        );

        const expiredMwRes = await fetch(`${baseUrl}/api/v1/projects`, {
            headers: { 'Cookie': `refreshA1=${expiredRefresh}` }
        });
        assert(expiredMwRes.status === 401, 'Protected route with only an expired refresh token returns HTTP 401');

        const noCookieRefreshRes = await fetch(`${baseUrl}/api/v1/workspace/refresh`, { method: 'POST' });
        assert(noCookieRefreshRes.status === 401, 'POST /workspace/refresh without any cookie returns HTTP 401');

        // CASE 19.4: Re-authenticating a known workspace after full expiry (frontend recovery path)
        console.log('\n--- 19.4 Re-authenticate Cached Workspace After Expiry ---');
        const reauthRes = await fetch(`${baseUrl}/api/v1/workspace/switch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Cookie': `refreshA1=${expiredRefresh}` },
            body: JSON.stringify({ workspaceId: ws1Id })
        });
        const reauthCookies = parseCookies(reauthRes);
        assert(reauthRes.status === 200, 'POST /workspace/switch re-authenticates the cached workspace (HTTP 200)');
        assert(Boolean(reauthCookies['accessA1']) && Boolean(reauthCookies['refreshA1']), 'Re-authentication issues fresh accessA1 and refreshA1');

        const unknownWsRes = await fetch(`${baseUrl}/api/v1/workspace/switch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ workspaceId: 'ws_DOESNOTEXIST' })
        });
        const unknownWsJson = await unknownWsRes.json();
        assert(unknownWsRes.status === 404, 'Switching to an unknown workspace returns HTTP 404');
        assert(/not found/i.test(unknownWsJson.message ?? ''), 'Unknown-workspace message contains "not found" (frontend relies on it)');

        // CASE 20: Switch / Connect to Existing Workspace (Multi-Browser / Multi-Device Workflow)
        console.log('\n--- 20. Switch / Connect to Existing Workspace (Multi-Browser) ---');

        // 20.1 Validation: Missing workspaceId rejected
        const switchMissingRes = await fetch(`${baseUrl}/api/v1/workspace/switch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
        assert(switchMissingRes.status === 400, 'Switch rejects missing workspaceId with HTTP 400');

        // 20.2 Validation: Non-existent workspaceId rejected
        const switchNotFoundRes = await fetch(`${baseUrl}/api/v1/workspace/switch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ workspaceId: 'ws_NONEXISTENT_999' })
        });
        assert(switchNotFoundRes.status === 404, 'Switch rejects non-existent workspaceId with HTTP 404');

        // 20.3 Success: Switch to existing workspace 1 from a clean device (no initial cookies)
        const switchValidRes = await fetch(`${baseUrl}/api/v1/workspace/switch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ workspaceId: ws1Id })
        });
        assert(switchValidRes.status === 200, 'Switch to existing workspace returns HTTP 200');
        const switchJson = await switchValidRes.json();
        assert(switchJson.data?.workspaceId === ws1Id, `Switched workspace data matches target ID: ${ws1Id}`);

        const switchedDeviceCookies = parseCookies(switchValidRes);
        assert(Boolean(switchedDeviceCookies['accessA1']), 'Switched session received fresh accessA1 cookie');
        assert(Boolean(switchedDeviceCookies['refreshA1']), 'Switched session received fresh refreshA1 cookie');

        // 20.4 Verify newly connected device can create and see projects in the existing workspace
        const newDeviceProjRes = await fetch(`${baseUrl}/api/v1/projects`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(switchedDeviceCookies)
            },
            body: JSON.stringify({
                name: 'Device 2 Project',
                description: 'Created after switching workspace on another device',
                color: '#16a34a'
            })
        });
        assert(newDeviceProjRes.status === 201, 'Device 2 creates project in old workspace with HTTP 201');
        const newDeviceProjJson = await newDeviceProjRes.json();
        assert(newDeviceProjJson.data?.name === 'Device 2 Project', 'Device 2 project name matches');

        const device2ListRes = await fetch(`${baseUrl}/api/v1/projects`, {
            headers: { 'Cookie': toCookieHeader(switchedDeviceCookies) }
        });
        const device2ListJson = await device2ListRes.json();
        assert(device2ListJson.data.some(p => p.name === 'Device 2 Project'), 'Device 2 project listed in workspace');

        // CASE 21: Full Dynamic Task Management via Backend API
        console.log('\n--- 21. Dynamic Task Management via Backend API ---');
        const createdDevice2Proj = device2ListJson.data.find(p => p.name === 'Device 2 Project');

        // 21.1 Create Task
        const createTaskRes = await fetch(`${baseUrl}/api/v1/projects/${createdDevice2Proj.id}/tasks`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(switchedDeviceCookies)
            },
            body: JSON.stringify({
                title: 'Build automated CI/CD pipeline',
                priority: 'high'
            })
        });
        assert(createTaskRes.status === 201, 'POST /projects/:id/tasks creates task with HTTP 201');
        const createTaskJson = await createTaskRes.json();
        assert(createTaskJson.data?.title === 'Build automated CI/CD pipeline', 'Created task title matches');
        assert(createTaskJson.data?.status === 'todo', 'Initial task status is todo');
        const createdTaskId = createTaskJson.data?.id;

        // 21.2 List Tasks
        const listTasksRes = await fetch(`${baseUrl}/api/v1/projects/${createdDevice2Proj.id}/tasks`, {
            headers: { 'Cookie': toCookieHeader(switchedDeviceCookies) }
        });
        assert(listTasksRes.status === 200, 'GET /projects/:id/tasks returns HTTP 200');
        const listTasksJson = await listTasksRes.json();
        assert(listTasksJson.data.length === 1, 'Returns 1 task in project');
        assert(listTasksJson.data[0].id === createdTaskId, 'Listed task ID matches created task ID');

        // 21.3 Update Task (Status Toggle & Priority)
        const updateTaskRes = await fetch(`${baseUrl}/api/v1/tasks/${createdTaskId}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(switchedDeviceCookies)
            },
            body: JSON.stringify({
                status: 'done'
            })
        });
        assert(updateTaskRes.status === 200, 'PATCH /tasks/:id updates task with HTTP 200');
        const updateTaskJson = await updateTaskRes.json();
        assert(updateTaskJson.data?.status === 'done', 'Task status successfully updated to done');

        // 21.4 IDOR Prevention: Workspace 2 cannot view or update Workspace 1 task
        const idorTaskGetRes = await fetch(`${baseUrl}/api/v1/tasks/${createdTaskId}`, {
            headers: { 'Cookie': toCookieHeader(ws2Cookies) }
        });
        assert(idorTaskGetRes.status === 404, 'Workspace 2 cannot view Workspace 1 task (HTTP 404 IDOR isolated)');

        const idorTaskUpdateRes = await fetch(`${baseUrl}/api/v1/tasks/${createdTaskId}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': toCookieHeader(ws2Cookies)
            },
            body: JSON.stringify({ title: 'Hacked task' })
        });
        assert(idorTaskUpdateRes.status === 404, 'Workspace 2 cannot update Workspace 1 task (HTTP 404 IDOR isolated)');

        // 21.5 Delete Task (Soft Delete)
        const deleteTaskRes = await fetch(`${baseUrl}/api/v1/tasks/${createdTaskId}`, {
            method: 'DELETE',
            headers: { 'Cookie': toCookieHeader(switchedDeviceCookies) }
        });
        assert(deleteTaskRes.status === 200, 'DELETE /tasks/:id returns HTTP 200');

        const postDeleteTasksRes = await fetch(`${baseUrl}/api/v1/projects/${createdDevice2Proj.id}/tasks`, {
            headers: { 'Cookie': toCookieHeader(switchedDeviceCookies) }
        });
        const postDeleteTasksJson = await postDeleteTasksRes.json();
        assert(postDeleteTasksJson.data.length === 0, 'Deleted task excluded from project task listing');

        const dbTaskDoc = await Task.findById(createdTaskId);
        assert(dbTaskDoc.isDelete === true, 'Task record soft-deleted in database (isDelete: true)');

        // CASE 22: Feedback & rating
        console.log('\n--- 22. Feedback & Rating ---');
        const postFeedback = (body, cookies = switchedDeviceCookies) => fetch(`${baseUrl}/api/v1/feedback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(cookies && { 'Cookie': toCookieHeader(cookies) }) },
            body: JSON.stringify(body)
        });
        const feedbackRes = await postFeedback({ rating: 5, category: 'idea', message: '  Great tool  ' });
        const feedbackJson = await feedbackRes.json();
        assert(feedbackRes.status === 201, 'POST /feedback returns HTTP 201');
        assert(feedbackJson.data?.rating === 5 && feedbackJson.data?.message === 'Great tool', 'Feedback rating and trimmed message returned');
        const dbFeedback = await Feedback.findById(feedbackJson.data?.id);
        const feedbackWs = await Workspace.findById(dbFeedback?.workspaceId);
        assert(Boolean(feedbackWs), 'Feedback is stored against the submitting workspace');
        assert((await postFeedback({ rating: 3 })).status === 201, 'Feedback accepts a rating without a message');
        for (const rating of [undefined, 0, 6, 2.5, '5']) {
            assert((await postFeedback({ rating })).status === 400, `Feedback rejects rating ${JSON.stringify(rating)} (HTTP 400)`);
        }
        assert((await postFeedback({ rating: 4, category: 'spam' })).status === 400, 'Feedback rejects unknown category (HTTP 400)');
        assert((await postFeedback({ rating: 4, message: 'x'.repeat(1001) })).status === 400, 'Feedback rejects message over 1000 characters (HTTP 400)');
        assert((await postFeedback({ rating: 4, message: { $gt: '' } })).status === 400, 'Feedback rejects non-text message (HTTP 400)');
        assert((await postFeedback({ rating: 4 }, null)).status === 401, 'Feedback requires a workspace session (HTTP 401)');

        // CASE 22.1: Today's tasks
        console.log("\n--- 22.1 Today's Tasks ---");
        const today = (path, method = 'GET', body, cookies = switchedDeviceCookies) => fetch(`${baseUrl}/api/v1/today${path}`, {
            method,
            headers: { 'Content-Type': 'application/json', ...(cookies && { 'Cookie': toCookieHeader(cookies) }) },
            body: body && JSON.stringify(body)
        });
        const todayList = async (date) => (await (await today(`?date=${date}`)).json()).data;
        const day1 = '2026-03-01';
        const day2 = '2026-03-02';
        const todayRes = await today('', 'POST', { title: '  Send invoice  ', date: day1 });
        const invoice = (await todayRes.json()).data;
        assert(todayRes.status === 201 && invoice.title === 'Send invoice' && invoice.isDone === false, 'POST /today adds a task (HTTP 201)');
        const callBank = (await (await today('', 'POST', { title: 'Call the bank', date: day1 })).json()).data;
        assert((await todayList(day1)).map(t => t.title).join() === 'Send invoice,Call the bank', 'GET /today lists the day in the order added');
        assert((await todayList('2026-02-28')).length === 0, 'Tasks do not show on earlier days');

        const tickRes = await today(`/${callBank.id}`, 'PATCH', { isDone: true, date: day1 });
        assert(tickRes.status === 200 && (await tickRes.json()).data.isDone === true, 'PATCH /today/:id marks a task done');
        assert((await todayList(day2)).map(t => t.title).join() === 'Send invoice', 'Only unfinished tasks carry over to the next day');
        await today(`/${invoice.id}`, 'PATCH', { isDone: true, date: day2 });
        const day2Tasks = await todayList(day2);
        assert(day2Tasks.length === 1 && day2Tasks[0].isDone && day2Tasks[0].date === day2, 'A carried-over task counts for the day it was ticked');

        for (const bad of [{ date: day1 }, { title: ' ', date: day1 }, { title: { a: 1 }, date: day1 }, { title: 'x'.repeat(201), date: day1 }, { title: 'x' }, { title: 'x', date: '2026-02-30' }, { title: 'x', date: { $gt: '' } }]) {
            assert((await today('', 'POST', bad)).status === 400, `POST /today rejects ${JSON.stringify(bad).slice(0, 50)} (HTTP 400)`);
        }
        assert((await today('')).status === 400, 'GET /today requires a date (HTTP 400)');
        assert((await today(`/${invoice.id}`, 'PATCH', { isDone: 'yes', date: day2 })).status === 400, 'PATCH /today rejects a non-boolean isDone (HTTP 400)');
        assert((await today('/not-an-id', 'DELETE')).status === 400, 'Invalid task ID returns HTTP 400');

        assert((await today('', 'GET', undefined, null)).status === 401, 'Today requires a workspace session (HTTP 401)');
        assert((await today(`/${invoice.id}`, 'PATCH', { isDone: false, date: day2 }, ws2Cookies)).status === 404, "Workspace 2 cannot update Workspace 1's task (HTTP 404 IDOR isolated)");
        assert((await today(`/${invoice.id}`, 'DELETE', undefined, ws2Cookies)).status === 404, "Workspace 2 cannot delete Workspace 1's task (HTTP 404 IDOR isolated)");
        const ws2Today = (await (await today(`?date=${day2}`, 'GET', undefined, ws2Cookies)).json()).data;
        assert(ws2Today.length === 0, "Workspace 2 cannot see Workspace 1's tasks");
        const history = async (query, cookies) => (await (await today(`/history${query}`, 'GET', undefined, cookies)).json()).data;
        await today('', 'POST', { title: 'Still open', date: day1 });
        const past = await history('?before=2026-03-03');
        assert(past.items.map(t => t.title).join() === 'Send invoice,Call the bank' && past.hasMore === false, 'History lists finished tasks, newest day first, without unfinished ones');
        assert((await history(`?before=${day2}`)).items.map(t => t.title).join() === 'Call the bank', 'History excludes the current day');
        assert((await history('?before=2026-03-03', ws2Cookies)).items.length === 0, "Workspace 2 cannot see Workspace 1's history");
        for (const bad of ['', '?before=yesterday', '?before=2026-03-03&page=0']) {
            assert((await today(`/history${bad}`)).status === 400, `History rejects "${bad}" (HTTP 400)`);
        }
        const historyOwner = (await TodayTask.findById(invoice.id)).workspaceId;
        await TodayTask.insertMany(Array.from({ length: 49 }, (_, i) => ({ workspaceId: historyOwner, title: `Old ${i}`, date: '2026-02-01', isDone: true })));
        const historyPages = [await history('?before=2026-03-03'), await history('?before=2026-03-03&page=2')];
        assert(historyPages[0].items.length === 50 && historyPages[0].hasMore && historyPages[1].items.length === 1 && !historyPages[1].hasMore, 'History is paginated');
        assert(new Set(historyPages.flatMap(p => p.items.map(t => t.id))).size === 51, 'History pages do not repeat or skip tasks');
        await TodayTask.deleteMany({ title: 'Still open' });

        assert((await today(`/${invoice.id}`, 'DELETE')).status === 200 && (await todayList(day2)).length === 0, 'DELETE /today/:id removes the task');
        assert((await TodayTask.findById(invoice.id)).isDelete === true, 'Deleted task is soft-deleted in database');

        // CASE 23: Admin feedback view
        console.log('\n--- 23. Admin Feedback View ---');
        const adminLogin = (password) => fetch(`${baseUrl}/api/v1/admin/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password })
        });
        const adminGet = (query = '', cookies) => fetch(`${baseUrl}/api/v1/admin/feedback${query}`, {
            headers: cookies ? { 'Cookie': toCookieHeader(cookies) } : {}
        });
        const adminPassword = 'e2e-admin-password-1';
        for (const unsafe of ['', 'short']) {
            dotenvConfig.adminPassword = unsafe;
            assert((await adminLogin(unsafe)).status === 503, `Admin login is off when ADMIN_PASSWORD is ${unsafe ? 'too short' : 'unset'} (HTTP 503)`);
            assert((await adminGet()).status === 503, 'Admin feedback is off too (HTTP 503)');
        }
        dotenvConfig.adminPassword = adminPassword;
        for (const wrong of ['wrong-password-123', '', undefined, { $ne: '' }]) {
            assert((await adminLogin(wrong)).status === 401, `Admin login rejects ${JSON.stringify(wrong)} (HTTP 401)`);
        }
        const adminLoginRes = await adminLogin(adminPassword);
        const adminCookies = parseCookies(adminLoginRes);
        const adminSetCookie = adminLoginRes.headers.getSetCookie().join();
        assert(adminLoginRes.status === 200 && Boolean(adminCookies.adminA1), 'Admin login sets the adminA1 cookie');
        assert(/HttpOnly/i.test(adminSetCookie) && /SameSite=Strict/i.test(adminSetCookie), 'Admin cookie is HttpOnly and SameSite=Strict');
        assert((await adminGet()).status === 401, 'Admin feedback requires login (HTTP 401)');
        assert((await adminGet('', { adminA1: switchedDeviceCookies.accessA1 })).status === 401, 'A workspace token is not accepted as an admin token (HTTP 401)');
        const forgedAdmin = jwt.sign({ role: 'admin' }, dotenvConfig.jwtSecret);
        assert((await adminGet('', { adminA1: forgedAdmin })).status === 401, 'An admin token signed with JWT_SECRET alone is rejected (HTTP 401)');
        assert((await fetch(`${baseUrl}/api/v1/projects`, { headers: { 'Cookie': `accessA1=${adminCookies.adminA1}` } })).status === 401, 'An admin token is not accepted as a workspace token (HTTP 401)');

        const adminListRes = await adminGet('', adminCookies);
        const adminList = (await adminListRes.json()).data;
        assert(adminListRes.status === 200 && adminList.items.length === 2 && adminList.matching === 2, 'Admin sees all feedback');
        assert(adminList.items[0].rating === 3 && adminList.items[1].message === 'Great tool', 'Feedback is listed newest first');
        assert(adminList.summary.average === 4 && adminList.summary.total === 2 && adminList.summary.byRating[5] === 1, 'Rating summary is correct');
        assert(adminList.items.every(i => !('workspaceId' in i)), 'Feedback list does not expose workspace IDs');
        const adminIdeas = (await (await adminGet('?rating=5&category=idea', adminCookies)).json()).data;
        assert(adminIdeas.items.length === 1 && adminIdeas.summary.total === 2, 'Filters narrow the list but not the summary');
        for (const bad of ['?rating=9', '?category=spam', '?page=0', '?page=abc']) {
            assert((await adminGet(bad, adminCookies)).status === 400, `Admin feedback rejects ${bad}`);
        }
        await Feedback.insertMany(Array.from({ length: 21 }, () => ({ workspaceId: dbFeedback.workspaceId, rating: 1 })));
        const adminPage2 = (await (await adminGet('?page=2', adminCookies)).json()).data;
        assert(adminPage2.totalPages === 2 && adminPage2.items.length === 3, 'Admin feedback is paginated');
        dotenvConfig.adminPassword = 'a-different-password-2';
        assert((await adminGet('', adminCookies)).status === 401, 'Changing ADMIN_PASSWORD ends existing admin sessions (HTTP 401)');

    } finally {
        console.log('\n[Step 4] Tearing down test environment...');
        await new Promise(r => server.close(r));
        try {
            if (mongoose.connection.readyState === 1) {
                await TodayTask.deleteMany({});
                await Feedback.deleteMany({});
                await Task.deleteMany({});
                await Page.deleteMany({});
                await Project.deleteMany({});
                await Workspace.deleteMany({});
            }
        } catch {
            // Ignore cleanup errors during teardown
        }
        await mongoose.disconnect();
        if (mongod) {
            mongod.kill('SIGTERM');
        }
        console.log('✓ Teardown complete.');
    }

    console.log('\n===============================================================');
    console.log('  TEST EXECUTION SUMMARY');
    console.log('===============================================================');
    console.log(`  Total Test Assertions: ${passedTests + failedTests}`);
    console.log(`  Passed:                ${passedTests}`);
    console.log(`  Failed:                ${failedTests}`);

    if (failedTests > 0) {
        console.error('\nFAILED: Some test assertions failed.');
        process.exit(1);
    } else {
        console.log(`\nALL ${passedTests}/${passedTests} TEST ASSERTIONS PASSED WITH ZERO ERRORS! ✓`);
        process.exit(0);
    }
}

main().catch(err => {
    console.error('Fatal test error:', err);
    process.exit(1);
});
