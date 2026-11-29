const { test, expect } = require('@playwright/test');

function email(tag) {
    return tag + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '@example.com';
}
async function open(page) {
    await page.goto('/');
    await expect(page.locator('#save-button')).toBeEnabled();
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
}
async function fill(page, address, phone = '') {
    await page.getByLabel('Nombre', { exact: false }).fill('María José Núñez');
    await page.getByLabel('Email', { exact: false }).fill(address);
    await page.getByLabel('Teléfono', { exact: false }).fill(phone);
}
async function save(page) {
    const response = page.waitForResponse(r => r.url().endsWith('/api/people.php') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Agregar persona' }).click();
    return response;
}
async function seed(page, count) {
    const token = await page.locator('meta[name="csrf-token"]').getAttribute('content');
    for (let i = 0; i < count; i++) {
        const response = await page.request.post('/api/people.php', {
            headers: { 'X-CSRF-Token': token },
            data: { name: 'Ana', email: email('seed'), phone: '' }
        });
        expect(response.status()).toBe(201);
    }
    await page.reload();
    await expect(page.locator('#save-button')).toBeEnabled();
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
}

test('alta Ajax, error de duplicado y persistencia tras recarga', async ({ page }) => {
    await open(page);
    let navigations = 0;
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations++; });
    const address = email('flow');
    await fill(page, address, '09' + String(Date.now()).slice(-7));
    expect((await save(page)).status()).toBe(201);
    await expect(page.locator('.person-card').first()).toContainText(address);
    await expect(page.locator('#form-status')).toContainText('Persona agregada');
    await expect(page.locator('#name')).toHaveValue('');
    expect(navigations).toBe(0);
    await fill(page, address.toUpperCase());
    expect((await save(page)).status()).toBe(409);
    await expect(page.locator('#email-error')).toContainText('ya está registrado');
    await expect(page.locator('#name')).toHaveValue('María José Núñez');
    await expect(page.locator('#email')).toHaveValue(address.toUpperCase());
    await page.reload();
    await expect(page.locator('.person-card').first()).toContainText(address);
});

test('validación puntual conserva valores y permite corregir', async ({ page }) => {
    await open(page);
    const address = email('invalid');
    await fill(page, address, '+59897680102');
    await page.getByRole('button', { name: 'Agregar persona' }).click();
    await expect(page.locator('#phone-error')).toContainText('9 dígitos');
    await expect(page.locator('#phone')).toBeFocused();
    await expect(page.locator('#name')).toHaveValue('María José Núñez');
    await expect(page.locator('#email')).toHaveValue(address);
    await expect(page.locator('#phone')).toHaveValue('+59897680102');
    await page.locator('#phone').fill('');
    expect((await save(page)).status()).toBe(201);
});

test('paginación dinámica y alta desde página dos', async ({ page }) => {
    await open(page);
    await seed(page, 9);
    let navigations = 0;
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations++; });
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.locator('#page-current')).toContainText('2 /');
    expect(await page.locator('.person-card').count()).toBeLessThanOrEqual(8);
    const address = email('secondpage');
    await fill(page, address);
    expect((await save(page)).status()).toBe(201);
    await expect(page.locator('#page-current')).toContainText('1 /');
    await expect(page.locator('.person-card').first()).toContainText(address);
    expect(await page.locator('.person-card').count()).toBeLessThanOrEqual(8);
    expect(navigations).toBe(0);
});

test('falla de red conserva datos y no confirma el alta', async ({ page }) => {
    await open(page);
    await page.route('**/api/people.php', async route => {
        if (route.request().method() === 'POST') return route.abort('failed');
        return route.continue();
    });
    const address = email('offline');
    await fill(page, address);
    await page.getByRole('button', { name: 'Agregar persona' }).click();
    await expect(page.locator('#form-status')).toContainText('No pudimos confirmar');
    await expect(page.locator('#email')).toHaveValue(address);
    await expect(page.locator('#name')).toHaveValue('María José Núñez');
    await expect(page.locator('#save-button')).toBeEnabled();
});

test('alta confirmada sigue visible si falla el listado posterior', async ({ page }) => {
    await open(page);
    await page.route('**/api/people.php?*', route => route.abort('failed'));
    const address = email('saved');
    await fill(page, address);
    expect((await save(page)).status()).toBe(201);
    await expect(page.locator('#form-status')).toContainText('Persona agregada');
    await expect(page.locator('.person-card').first()).toContainText(address);
    await expect(page.locator('#retry-button')).toBeVisible();
    await expect(page.locator('#empty-state')).toBeHidden();
});

test('CSRF expirado se renueva sin reenviar automáticamente', async ({ page }) => {
    await open(page);
    let posts = 0;
    let navigations = 0;
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations++; });
    await page.route('**/api/people.php', async route => {
        if (route.request().method() !== 'POST') return route.continue();
        posts++;
        if (posts === 1) {
            return route.fulfill({
                status: 403, contentType: 'application/json',
                body: JSON.stringify({ error: { code: 'csrf_failed', message: 'Expired', fields: {} } })
            });
        }
        return route.continue();
    });
    const address = email('csrf');
    await fill(page, address);
    await save(page);
    await expect(page.locator('#form-status')).toContainText('Sesión actualizada');
    expect(posts).toBe(1);
    await expect(page.locator('#email')).toHaveValue(address);
    expect((await save(page)).status()).toBe(201);
    await expect(page.locator('.person-card').first()).toContainText(address);
    expect(navigations).toBe(0);
});

test('envíos repetidos durante una solicitud generan un solo POST', async ({ page }) => {
    await open(page);
    let posts = 0;
    await page.route('**/api/people.php', async route => {
        if (route.request().method() === 'POST') {
            posts++;
            await new Promise(resolve => setTimeout(resolve, 300));
        }
        await route.continue();
    });
    await fill(page, email('double'));
    await page.locator('#person-form').evaluate(form => {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await expect(page.locator('#form-status')).toContainText('Persona agregada');
    expect(posts).toBe(1);
});

test('responsive, teclado, sin tablas ni dependencias externas', async ({ page }, testInfo) => {
    const errors = [];
    const external = [];
    const expectedOrigin = new URL(testInfo.project.use.baseURL).origin;
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
        if (!request.url().startsWith(expectedOrigin + '/') && !request.url().startsWith('data:')) external.push(request.url());
    });
    await open(page);
    await seed(page, 1);
    for (const width of [320, 375, 768, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await expect(page.locator('#save-button')).toBeVisible();
        expect(await page.locator('.person-card').count()).toBeLessThanOrEqual(8);
    }
    expect(await page.locator('table').count()).toBe(0);
    await page.locator('#name').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#email')).toBeFocused();
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.screenshot({ path: testInfo.outputPath('desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 375, height: 900 });
    await page.screenshot({ path: testInfo.outputPath('mobile.png'), fullPage: true });
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
});
