const { test } = require('node:test');
const assert = require('node:assert/strict');
const base = process.env.TEST_URL || 'http://localhost:8081';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) {
    throw new Error('These write tests must target the isolated local test application.');
}
async function session() {
    const response = await fetch(base + '/api/csrf.php');
    assert.equal(response.status, 200);
    const cookies = response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
    const { token } = await response.json();
    return {
        token, cookies,
        async post(data, extra = {}) {
            return fetch(base + '/api/people.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Cookie: cookies, 'X-CSRF-Token': token, ...extra },
                body: JSON.stringify(data),
            });
        }
    };
}
const unique = Date.now().toString(36);
const person = (suffix, phone = '') => ({ name: 'María Núñez', email: unique + suffix + '@example.com', phone });

test('HTTP contract, pagination, concurrency and security', async (t) => {
    const client = await session();
    await t.test('database-backed health and JSON security headers', async () => {
        const response = await fetch(base + '/api/health.php');
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { status: 'ok' });
        assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
        assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
        assert.equal(response.headers.get('cache-control'), 'no-store');
    });
    await t.test('rejects bypassed validation and malformed types', async () => {
        let response = await client.post({ name: ' ', email: 'invalid', phone: '+59897680102' });
        assert.equal(response.status, 422);
        const fields = {
            name: 'Ingresá tu nombre.',
            email: 'Ingresá un email con formato válido, por ejemplo nombre@ejemplo.com.',
            phone: 'El teléfono debe tener exactamente 9 dígitos y comenzar con 09, sin espacios, guiones ni +598.'
        };
        assert.deepEqual((await response.json()).error, {
            code: 'validation_failed', message: 'Revisá los campos indicados. ' + Object.values(fields).join(' '), fields
        });
        for (const data of [{ ...person('array'), email: [] }, { ...person('null'), phone: null }, { ...person('unknown'), id: 99 }]) {
            response = await client.post(data);
            assert.equal(response.status, 400);
        }
        response = await client.post({ ...person('newline'), phone: '097680102\n' });
        assert.equal(response.status, 422);
    });
    await t.test('checks method, page and media type', async () => {
        assert.equal((await fetch(base + '/api/people.php', { method: 'DELETE' })).status, 405);
        for (const query of ['page=0', 'page=-1', 'page[]=1', 'page=1&size=1000', 'page=1.1', 'page=9999999999']) {
            assert.equal((await fetch(base + '/api/people.php?' + query)).status, 400);
        }
        const wrongType = await client.post(person('media'), { 'Content-Type': 'text/plain' });
        assert.equal(wrongType.status, 415);
        const invalid = await fetch(base + '/api/people.php', {
            method: 'POST', headers: { Cookie: client.cookies, 'X-CSRF-Token': client.token, 'Content-Type': 'application/json' },
            body: '{"name":'
        });
        assert.equal(invalid.status, 400);
    });
    await t.test('requires CSRF token and matching origin', async () => {
        const missingToken = await client.post(person('csrf'), { 'X-CSRF-Token': '' });
        assert.equal(missingToken.status, 403);
        assert.equal((await missingToken.json()).error.code, 'csrf_failed');
        const wrongOrigin = await client.post(person('origin'), { Origin: 'https://untrusted.example' });
        assert.equal(wrongOrigin.status, 403);
        const error = (await wrongOrigin.json()).error;
        assert.equal(error.code, 'origin_mismatch');
        assert.ok(error.message.includes(base));
    });
    await t.test('alternate entry host redirects before creating a session', async () => {
        const alternate = new URL(base);
        alternate.hostname = '127.0.0.1';
        for (const method of ['GET', 'HEAD']) {
            const response = await fetch(alternate, { method, redirect: 'manual' });
            assert.equal(response.status, 302);
            assert.equal(response.headers.get('location'), base + '/');
            assert.equal(response.headers.get('set-cookie'), null);
            assert.equal(response.headers.get('cache-control'), 'no-store');
        }
    });
    await t.test('persists 17 contacts and lists at most eight with latest first', async () => {
        const before = await (await fetch(base + '/api/people.php')).json();
        for (let i = 0; i < 17; i++) {
            const response = await client.post(person('seed' + i));
            assert.equal(response.status, 201);
            const saved = (await response.json()).data;
            assert.equal(saved.phone, null);
            assert.match(saved.created_at, /Z$/);
        }
        const response = await (await fetch(base + '/api/people.php')).json();
        assert.equal(response.data.length, 8);
        assert.equal(response.data[0].email, person('seed16').email);
        assert.equal(response.pagination.total, before.pagination.total + 17);
        const all = [];
        for (let i = 1; i <= response.pagination.total_pages; i++) {
            const result = await (await fetch(base + '/api/people.php?page=' + i)).json();
            assert.ok(result.data.length <= 8);
            all.push(...result.data);
        }
        assert.equal(new Set(all.map(p => p.id)).size, response.pagination.total);
    });
    await t.test('rejects duplicates outside current page, ignoring email case', async () => {
        const duplicate = await client.post({ ...person('seed0'), email: person('seed0').email.toUpperCase() });
        assert.equal(duplicate.status, 409);
        assert.deepEqual((await duplicate.json()).error, {
            code: 'duplicate_data',
            message: 'Revisá los campos indicados. Este email ya está registrado.',
            fields: { email: 'Este email ya está registrado.' }
        });
    });
    await t.test('concurrent email inserts return one 201 and one 409', async () => {
        const other = await session();
        const data = person('race');
        const results = await Promise.all([client.post(data), other.post({ ...data, email: data.email.toUpperCase() })]);
        assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
    });
    await t.test('concurrent phone inserts return one 201 and one 409', async () => {
        const other = await session();
        const phone = '09' + String(Date.now()).slice(-7);
        const results = await Promise.all([client.post(person('phoneone', phone)), other.post(person('phonetwo', phone))]);
        assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
        const error = (await results.find(response => response.status === 409).json()).error;
        assert.deepEqual(error.fields, { phone: 'Este teléfono ya está registrado.' });
        assert.equal(error.message, 'Revisá los campos indicados. Este teléfono ya está registrado.');
    });
    await t.test('SQL punctuation is stored as data, HTML is rejected', async () => {
        const apostrophe = person('apostrophe');
        apostrophe.email = "o'hara+" + unique + '@example.com';
        assert.equal((await client.post(apostrophe)).status, 201);
        assert.equal((await client.post({ ...person('xss'), name: '<img src=x onerror=alert(1)>' })).status, 422);
        const listing = await (await fetch(base + '/api/people.php')).json();
        assert.ok(listing.data.some(p => p.email === apostrophe.email));
    });
    await t.test('server rejects oversized request', async () => {
        // Include a request above PHP's separate post_max_size, not only Apache's limit.
        for (const size of [8193, 9000, 17000]) {
            const response = await client.post({ ...person('large'), name: 'a'.repeat(size) });
            assert.equal(response.status, 413);
            assert.match(response.headers.get('content-type'), /^application\/json\b/);
            assert.equal(response.headers.get('cache-control'), 'no-store');
            assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
            assert.deepEqual(await response.json(), {
                error: {
                    code: 'payload_too_large',
                    message: 'La solicitud supera el tamaño permitido.',
                    fields: {}
                }
            });
        }
    });
    await t.test('Apache returns one JSON error for oversized chunked bodies', async () => {
        const response = await new Promise((resolve, reject) => {
            const transport = require(new URL(base).protocol === 'https:' ? 'node:https' : 'node:http');
            const request = transport.request(base + '/api/people.php', {
                method: 'POST',
                headers: {
                    Cookie: client.cookies,
                    'X-CSRF-Token': client.token,
                    'Content-Type': 'application/json',
                    'Transfer-Encoding': 'chunked'
                }
            }, incoming => {
                let body = '';
                incoming.setEncoding('utf8');
                incoming.on('data', chunk => { body += chunk; });
                incoming.on('end', () => resolve({ status: incoming.statusCode, headers: incoming.headers, body }));
                incoming.on('error', reject);
            });
            request.on('error', reject);
            request.write('{"name":"' + 'a'.repeat(4500));
            request.end('a'.repeat(4500) + '","email":"large@example.com"}');
        });
        assert.equal(response.status, 413);
        assert.match(response.headers['content-type'], /^application\/json\b/);
        assert.equal(JSON.parse(response.body).error.code, 'payload_too_large');
    });
    await t.test('private files cannot be fetched', async () => {
        for (const resource of [
            '/.env', '/.git/config', '/database/schema.sql', '/composer.json',
            '/src/Config.php', '/src/bootstrap.php', '/src/Repository/PersonRepository.php',
            '/src/Security/Csrf.php', '/bin/migrate.php'
        ]) {
            const response = await fetch(base + resource);
            assert.ok([403, 404].includes(response.status), resource);
        }
    });
});
