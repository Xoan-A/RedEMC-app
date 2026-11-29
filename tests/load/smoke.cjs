const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { mkdir, writeFile } = require('node:fs/promises');
const { performance } = require('node:perf_hooks');
const { setTimeout: sleep } = require('node:timers/promises');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const execute = promisify(execFile);
const root = path.resolve(__dirname, '../..');
const base = new URL(process.env.TEST_URL || 'http://localhost:8081');
const report = { stages: [], resourceSamples: [], resourceErrors: 0 };
let currentStage = 'setup';

async function docker(args) {
    return (await execute('docker', args, { cwd: root, timeout: 15000, windowsHide: true })).stdout.trim();
}

async function assertIsolatedTarget() {
    if (base.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(base.hostname)
        || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
        throw new Error('Load tests require the isolated local app-test origin.');
    }
    const configuration = JSON.parse(await docker(['compose', 'exec', '-T', 'app-test', 'php', '-r',
        'echo json_encode([getenv("APP_ENV"), getenv("DB_DATABASE"), getenv("APP_URL")]);']));
    if (configuration[0] !== 'test' || configuration[1] !== 'redemc_test'
        || configuration[2] !== base.origin) {
        throw new Error('Target must match app-test configured with APP_ENV=test and redemc_test.');
    }
    report.target = base.origin;
    report.database = configuration[1];
}

function statistics(name, clients) {
    return { name, clients, durations: [], statuses: {}, failures: 0 };
}

async function request(stats, endpoint, expectedStatus, validate, options = {}) {
    const started = performance.now();
    try {
        const response = await fetch(new URL(endpoint, base), {
            ...options, redirect: 'error', signal: AbortSignal.timeout(5000)
        });
        stats.statuses[response.status] = (stats.statuses[response.status] || 0) + 1;
        const body = await response.json();
        if (response.status !== expectedStatus || !validate(body)) stats.failures++;
        return { response, body };
    } catch {
        stats.failures++;
        return null;
    } finally {
        stats.durations.push(performance.now() - started);
    }
}

function validListing(body) {
    return Array.isArray(body.data) && body.data.length <= 8 && body.pagination?.page_size === 8
        && Number.isInteger(body.pagination.total);
}

function summarize(stats, started) {
    const sorted = [...stats.durations].sort((a, b) => a - b);
    const percentile = fraction => sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)] ?? 0;
    return {
        name: stats.name, clients: stats.clients, requests: sorted.length, failures: stats.failures,
        statuses: stats.statuses, elapsedSeconds: +((performance.now() - started) / 1000).toFixed(3),
        latencyMs: { p50: +percentile(0.5).toFixed(2), p95: +percentile(0.95).toFixed(2),
            max: +(sorted.at(-1) ?? 0).toFixed(2) }
    };
}

async function readStage(clients) {
    const stats = statistics('read-' + clients, clients);
    currentStage = stats.name;
    const started = performance.now();
    const deadline = started + 30000;
    await Promise.all(Array.from({ length: clients }, async () => {
        while (performance.now() < deadline) {
            await request(stats, '/api/people.php?page=1', 200, validListing);
            const remaining = deadline - performance.now();
            if (remaining > 0) await sleep(Math.min(1000, remaining));
        }
    }));
    const summary = summarize(stats, started);
    report.stages.push(summary);
    console.log(JSON.stringify(summary));
}

async function createSessions() {
    const setup = statistics('sessions', 5);
    const started = performance.now();
    const sessions = await Promise.all(Array.from({ length: 5 }, async () => {
        const result = await request(setup, '/api/csrf.php', 200, body => typeof body.token === 'string');
        if (!result || typeof result.body.token !== 'string') throw new Error('CSRF setup failed.');
        return {
            token: result.body.token,
            cookies: result.response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ')
        };
    }));
    report.stages.push(summarize(setup, started));
    if (setup.failures) throw new Error('CSRF setup failed.');
    return sessions;
}

async function writeStage(sessions, verification) {
    const before = await request(verification, '/api/people.php?page=1', 200, validListing);
    if (!before || !validListing(before.body)) throw new Error('Cannot read initial count.');
    const stats = statistics('write-20', sessions.length);
    currentStage = stats.name;
    const runId = randomUUID();
    const ids = new Set();
    let next = 0;
    const started = performance.now();
    await Promise.all(sessions.map(async session => {
        while (next < 20) {
            const index = next++;
            const result = await request(stats, '/api/people.php', 201, body => typeof body.data?.id === 'string', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Origin: base.origin,
                    Cookie: session.cookies, 'X-CSRF-Token': session.token },
                body: JSON.stringify({ name: 'Persona Carga', email: `load-${runId}-${index}@example.com` })
            });
            if (result?.response.status === 201 && result.body.data?.id) ids.add(result.body.data.id);
        }
    }));
    const summary = summarize(stats, started);
    report.stages.push(summary);
    console.log(JSON.stringify(summary));
    currentStage = 'verification';
    const after = await request(verification, '/api/people.php?page=1', 200, validListing);
    if (!after || !validListing(after.body)) throw new Error('Cannot read final count.');
    const found = new Set();
    for (let page = 1; page <= 3; page++) {
        const listing = await request(verification, '/api/people.php?page=' + page, 200, validListing);
        for (const person of listing?.body.data || []) if (ids.has(person.id)) found.add(person.id);
    }
    report.persistence = { expected: 20, returnedIds: ids.size, listedIds: found.size,
        countDelta: after.body.pagination.total - before.body.pagination.total };
    if (ids.size !== 20 || found.size !== 20 || report.persistence.countDelta !== 20) {
        throw new Error('Twenty persisted records were not verified. Do not run concurrent writers.');
    }
}

async function collectResources(isDone) {
    let ids;
    try {
        ids = (await docker(['compose', 'ps', '-q', 'app-test', 'db'])).split(/\s+/).filter(Boolean);
        if (ids.length !== 2) throw new Error('Expected app-test and db containers.');
    } catch {
        report.resourceErrors++;
        return;
    }
    while (!isDone()) {
        try {
            const stage = currentStage;
            const rows = (await docker(['stats', '--no-stream', '--format', '{{json .}}', ...ids]));
            for (const line of rows.split('\n').filter(Boolean)) {
                const sample = JSON.parse(line);
                report.resourceSamples.push({ stage, name: sample.Name,
                    cpuPercent: parseFloat(sample.CPUPerc), memory: sample.MemUsage });
            }
        } catch { report.resourceErrors++; }
        if (!isDone()) await sleep(5000);
    }
}

async function main() {
    await assertIsolatedTarget();
    report.startedAt = new Date().toISOString();
    report.host = { platform: os.platform(), architecture: os.arch(), logicalCpus: os.cpus().length,
        ramGiB: +(os.totalmem() / 1024 ** 3).toFixed(2), node: process.version };
    const verification = statistics('verification', 1);
    const verifyStarted = performance.now();
    const sessions = await createSessions();
    let done = false;
    const resources = collectResources(() => done);
    try {
        await readStage(5);
        await readStage(10);
        await writeStage(sessions, verification);
    } catch (error) {
        report.error = error.message;
        process.exitCode = 1;
    } finally {
        done = true;
        await resources;
        report.stages.push(summarize(verification, verifyStarted));
        if (report.stages.some(stage => stage.failures)) process.exitCode = 1;
        await mkdir(path.join(root, 'test-results'), { recursive: true });
        await writeFile(path.join(root, 'test-results/load-summary.json'), JSON.stringify(report, null, 2) + '\n');
        console.log(JSON.stringify({ persistence: report.persistence, resourceSamples: report.resourceSamples.length,
            resourceErrors: report.resourceErrors, report: 'test-results/load-summary.json' }));
    }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
