const fs = require('node:fs/promises');
const base = process.env.TEST_URL || 'http://localhost:8081';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) {
    throw new Error('Persistence check requires the isolated local application.');
}
(async () => {
    const marker = 'test-results/persistence.json';
    if (process.argv[2] === 'create') {
        const csrf = await fetch(base + '/api/csrf.php');
        const cookies = csrf.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
        const { token } = await csrf.json();
        const email = 'persistence-' + Date.now() + '@example.com';
        const response = await fetch(base + '/api/people.php', {
            method: 'POST',
            headers: { Cookie: cookies, 'X-CSRF-Token': token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'José Núñez', email })
        });
        if (response.status !== 201) throw new Error('Persistence setup failed: ' + response.status);
        const { data } = await response.json();
        await fs.mkdir('test-results', { recursive: true });
        await fs.writeFile(marker, JSON.stringify({ id: data.id, email }));
        console.log('Persistence marker inserted.');
    } else if (process.argv[2] === 'check') {
        const saved = JSON.parse(await fs.readFile(marker, 'utf8'));
        const response = await fetch(base + '/api/people.php?page=1');
        if (response.status !== 200) throw new Error('Persistence lookup failed.');
        const listing = await response.json();
        if (!listing.data.some(person => person.id === saved.id && person.email === saved.email)) {
            throw new Error('Persisted marker missing after application restart.');
        }
        console.log('Persistence verified after application restart and fresh session.');
    } else {
        throw new Error('Use create or check.');
    }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
