const { test, expect } = require('@playwright/test');

test('un origen distinto indica la direccion correcta sin renovar sesion, guardar ni recargar', async ({ page, baseURL }) => {
    const alternate = new URL(baseURL);
    alternate.hostname = '127.0.0.1';
    // Keep an already-open page at the alternate host to exercise the API guard.
    // Only the document is intercepted; both POSTs reach the real PHP endpoint.
    await page.route(alternate.href, async route => {
        const document = await route.fetch({ url: new URL('/', baseURL).href });
        await route.fulfill({ response: document });
    });
    await page.goto(alternate.href);
    await expect(page.locator('#save-button')).toBeEnabled();
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
    const before = await (await page.request.get(baseURL + '/api/people.php?page=1')).json();
    let renewals = 0;
    let navigations = 0;
    page.on('request', request => {
        if (new URL(request.url()).pathname === '/api/csrf.php') renewals++;
    });
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations++; });
    await page.locator('#name').fill('María Núñez');
    const email = 'origin-' + Date.now() + '@example.com';
    await page.locator('#email').fill(email);

    for (let attempt = 0; attempt < 2; attempt++) {
        const response = page.waitForResponse(r => r.url().endsWith('/api/people.php') && r.request().method() === 'POST');
        await page.locator('#save-button').click();
        const rejected = await response;
        expect(rejected.status()).toBe(403);
        expect((await rejected.json()).error.code).toBe('origin_mismatch');
        await expect(page.locator('#form-status')).toContainText(baseURL);
        await expect(page.locator('#form-status')).toHaveClass(/is-error/);
        await expect(page.locator('#save-button')).toBeEnabled();
        await expect(page.locator('#name')).toHaveValue('María Núñez');
        await expect(page.locator('#email')).toHaveValue(email);
    }

    const after = await (await page.request.get(baseURL + '/api/people.php?page=1')).json();
    expect(after.pagination.total).toBe(before.pagination.total);
    expect(renewals).toBe(0);
    expect(navigations).toBe(0);
});

test('la URL publicada por Docker redirige antes del formulario y el alta sigue por Ajax', async ({ page, baseURL }) => {
    const alternate = new URL(baseURL);
    alternate.hostname = '127.0.0.1';
    const response = await page.goto(alternate.href);
    await expect(page).toHaveURL(new URL('/', baseURL).href);
    expect(response.request().redirectedFrom().url()).toBe(alternate.href);
    await expect(page.locator('#save-button')).toBeEnabled();
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
    let navigations = 0;
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations++; });
    const email = 'launcher-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '@example.com';

    for (const expected of [201, 409]) {
        await page.locator('#name').fill('María Núñez');
        await page.locator('#email').fill(email);
        const response = page.waitForResponse(r => r.url().endsWith('/api/people.php') && r.request().method() === 'POST');
        await page.locator('#save-button').click();
        expect((await response).status()).toBe(expected);
        await expect(page.locator('#save-button')).toBeEnabled();
        if (expected === 201) {
            await expect(page.locator('.person-card').first()).toContainText(email);
        } else {
            await expect(page.locator('#email')).toHaveValue(email);
            await expect(page.locator('#email')).toHaveClass(/is-invalid/);
        }
    }
    expect(navigations).toBe(0);
});
