const { test, expect } = require('@playwright/test');
const { expectNoHorizontalOverflow } = require('./helpers/layout.cjs');

async function ready(page) {
    await page.goto('/');
    await expect(page.locator('#save-button')).toBeEnabled();
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
}
async function seed(page) {
    const token = await page.locator('meta[name="csrf-token"]').getAttribute('content');
    for (let i = 0; i < 9; i++) {
        const response = await page.request.post('/api/people.php', {
            headers: { 'X-CSRF-Token': token },
            data: { name: 'Ana', email: 'late-' + Date.now() + '-' + i + '@example.com' }
        });
        expect(response.status()).toBe(201);
    }
    await ready(page);
}

test('respuesta antigua del listado no sobrescribe un alta nueva', async ({ page }) => {
    await ready(page);
    await seed(page);
    let delayed = false;
    await page.route('**/api/people.php?page=2', async route => {
        delayed = true;
        const response = await route.fetch();
        await new Promise(resolve => setTimeout(resolve, 450));
        try { await route.fulfill({ response }); } catch { /* request was intentionally aborted */ }
    });
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect.poll(() => delayed).toBe(true);
    const address = 'late-new-' + Date.now() + '@example.com';
    await page.locator('#name').fill('José Núñez');
    await page.locator('#email').fill(address);
    await page.getByRole('button', { name: 'Agregar persona' }).click();
    await expect(page.locator('#form-status')).toContainText('Persona agregada');
    await expect(page.locator('.person-card').first()).toContainText(address);
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
    await page.waitForTimeout(500);
    await expect(page.locator('.person-card').first()).toContainText(address);
    await expect(page.locator('#page-current')).toContainText('1 /');
});

test('error inicial de listado se distingue de vacío y permite reintentar', async ({ page }) => {
    await page.route('**/api/people.php?*', route => route.fulfill({
        status: 503, contentType: 'application/json',
        body: JSON.stringify({ error: { code: 'database_unavailable', message: 'Unavailable', fields: {} } })
    }));
    await ready(page);
    await expect(page.locator('#list-message')).toContainText('No se pudo cargar');
    await expect(page.locator('#empty-state')).toBeHidden();
    await page.unroute('**/api/people.php?*');
    await page.getByRole('button', { name: 'Reintentar listado' }).click();
    await expect(page.locator('#retry-area')).toBeHidden();
    await expect(page.locator('#list-message')).toHaveText('');
});

test('fallar las reglas del formulario permite reintentar aunque se pagine el listado', async ({ page }) => {
    let rulesAvailable = false;
    await page.route('**/assets/validation-rules.json', route => rulesAvailable
        ? route.continue()
        : route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
    await page.route('**/api/people.php?*', route => {
        const current = Number(new URL(route.request().url()).searchParams.get('page'));
        return route.fulfill({ json: {
            data: [{ id: String(current), name: 'Ana', email: 'ana@example.com', phone: null,
                created_at: '2026-11-27T12:00:00.000000Z' }],
            pagination: { page: current, page_size: 8, total: 9, total_pages: 2 }
        } });
    });
    await page.goto('/');
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('#form-status')).toContainText('No se pudo preparar el formulario');
    await page.locator('#name').fill('María');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.locator('#page-current')).toHaveText('2 / 2');
    const retry = page.getByRole('button', { name: /Reintentar/ });
    await expect(retry).toBeVisible();
    const failedRetry = page.waitForResponse(response =>
        response.url().endsWith('/assets/validation-rules.json') && response.status() === 503);
    await retry.click();
    await failedRetry;
    await expect(retry).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('#form-status')).toContainText('No se pudo preparar el formulario');
    await expect(retry).toBeVisible();
    await expect(page.locator('#retry-area')).toBeHidden();
    rulesAvailable = true;
    await retry.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#save-button')).toBeEnabled();
    await expect(retry).toBeHidden();
    await expect(page.locator('#name')).toHaveValue('María');
    await expect(page.locator('#name')).toBeFocused();
    await expect(page.locator('#page-current')).toHaveText('2 / 2');
});

test('email largo y zoom no desbordan y la preferencia de movimiento se respeta', async ({ page }) => {
    await ready(page);
    const address = 'a'.repeat(64) + '@' + 'b'.repeat(63) + '.example.com';
    const token = await page.locator('meta[name="csrf-token"]').getAttribute('content');
    const response = await page.request.post('/api/people.php', {
        headers: { 'X-CSRF-Token': token }, data: { name: 'María', email: address }
    });
    // The same test runs on three engines; only the first insertion is new.
    expect([201, 409]).toContain(response.status());
    await ready(page);
    await page.setViewportSize({ width: 320, height: 900 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await expectNoHorizontalOverflow(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('#save-button')).toBeVisible();
    const animations = await page.locator('.person-card').first().evaluate(el => getComputedStyle(el).animationName);
    expect(animations).toBe('none');
});
