const { test } = require('node:test');
const assert = require('node:assert/strict');
const base = process.env.RATE_TEST_URL || 'http://localhost:8082';
const normal = process.env.TEST_URL || 'http://localhost:8081';
for (const url of [base, normal]) {
    if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
        throw new Error('Rate limit write tests require the isolated local test applications.');
    }
}
async function session() {
    const response = await fetch(base + '/api/csrf.php');
    assert.equal(response.status, 200);
    return {
        token: (await response.json()).token,
        cookies: response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ')
    };
}
async function rejected(response) {
    assert.equal(response.status, 429);
    const wait = Number(response.headers.get('retry-after'));
    assert.ok(wait > 0 && wait <= 60);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match(response.headers.get('content-type'), /^application\/json\b/);
    assert.equal((await response.json()).error.code, 'rate_limited');
}

test('Shared MySQL rate limit and HTTP 429 contract', async (t) => {
    await t.test('GET budget is shared across cookies and forwarded headers cannot bypass it', async () => {
        for (let i = 0; i < 6; i++) {
            const client = await session();
            const response = await fetch(base + '/api/people.php', { headers: { Cookie: client.cookies } });
            assert.equal(response.status, 200);
        }
        await rejected(await fetch(base + '/api/people.php', {
            headers: { 'X-Forwarded-For': '203.0.113.1', Forwarded: 'for=203.0.113.2' }
        }));
    });
    await t.test('concurrent POSTs on separate sessions accept exactly three and persist only those three', async () => {
        const before = (await (await fetch(normal + '/api/people.php')).json()).pagination.total;
        const clients = await Promise.all(Array.from({ length: 12 }, () => session()));
        const batch = Date.now();
        const responses = await Promise.all(clients.map((client, index) => fetch(base + '/api/people.php', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json', Cookie: client.cookies, 'X-CSRF-Token': client.token
            },
            body: JSON.stringify({ name: 'Ana', email: 'quota-' + batch + '-' + index + '@example.com' })
        })));
        assert.equal(responses.filter(response => response.status === 201).length, 3);
        assert.equal(responses.filter(response => response.status === 429).length, 9);
        for (const response of responses) {
            if (response.status === 429) await rejected(response);
        }
        const after = (await (await fetch(normal + '/api/people.php')).json()).pagination.total;
        assert.equal(after, before + 3);
    });
    await t.test('health, CSRF renewal and method validation keep working after quota exhaustion', async () => {
        assert.equal((await fetch(base + '/api/health.php')).status, 200);
        await session();
        assert.equal((await fetch(base + '/api/people.php', { method: 'DELETE' })).status, 405);
    });
});
