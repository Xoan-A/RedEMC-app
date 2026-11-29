const { test, expect } = require('@playwright/test');

async function ready(page) {
    await page.goto('/');
    await expect(page.locator('#save-button')).toBeEnabled();
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
}
function address() {
    return 'focus-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '@example.com';
}
async function fill(page, email) {
    await page.locator('#name').fill('María Núñez');
    await page.locator('#email').fill(email);
}

test('éxito enfoca el nuevo primer registro y conserva el foco al actualizar', async ({ page }) => {
    await ready(page);
    let releaseList;
    const gate = new Promise(resolve => { releaseList = resolve; });
    await page.route('**/api/people.php?*', async route => {
        await gate;
        await route.continue();
    });
    const email = address();
    await fill(page, email);
    try {
        await page.getByRole('button', { name: 'Agregar persona' }).click();
        const first = page.locator('.person-card').first();
        await expect(first).toContainText(email);
        await expect(first).toBeFocused();
        await expect(first).toHaveAttribute('tabindex', '-1');
        await expect(first).toHaveAccessibleName('María Núñez');
    } finally {
        releaseList();
    }
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('.person-card').first()).toBeFocused();
    await expect(page.locator('#name')).toHaveValue('');
    await expect(page.locator('#name')).toBeEnabled();
});

test('actualizar el listado no roba el foco si la persona vuelve al formulario', async ({ page }) => {
    await ready(page);
    let releaseList;
    const gate = new Promise(resolve => { releaseList = resolve; });
    await page.route('**/api/people.php?*', async route => {
        await gate;
        await route.continue();
    });
    await fill(page, address());
    try {
        await page.getByRole('button', { name: 'Agregar persona' }).click();
        await expect(page.locator('.person-card').first()).toBeFocused();
        await page.locator('#name').fill('José');
        await expect(page.locator('#name')).toBeFocused();
    } finally {
        releaseList();
    }
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('#name')).toBeFocused();
    await expect(page.locator('#name')).toHaveValue('José');
});

test('error real de email duplicado enfoca el campo después de habilitarlo', async ({ page }) => {
    await ready(page);
    const email = address();
    const token = await page.locator('meta[name="csrf-token"]').getAttribute('content');
    const response = await page.request.post('/api/people.php', {
        headers: { 'X-CSRF-Token': token }, data: { name: 'Ana', email }
    });
    expect(response.status()).toBe(201);
    await fill(page, email.toUpperCase());
    await page.getByRole('button', { name: 'Agregar persona' }).click();
    await expect(page.locator('#email-error')).toContainText('ya está registrado');
    await expect(page.locator('#email')).toBeEnabled();
    await expect(page.locator('#email')).toBeFocused();
    await expect(page.locator('#email')).toHaveValue(email.toUpperCase());
    await expect(page.locator('#name')).toHaveValue('María Núñez');
});

test('422 del servidor enfoca el primer campo inválido y conserva todos los datos', async ({ page }) => {
    await ready(page);
    await page.route('**/api/people.php', route => route.fulfill({
        status: 422, contentType: 'application/json',
        body: JSON.stringify({ error: {
            code: 'validation_failed', message: 'Revisá los campos indicados.',
            fields: { name: 'Revisá el nombre.', email: 'Revisá el email.' }
        } })
    }));
    const email = address();
    await fill(page, email);
    await page.locator('#phone').fill('097680102');
    await page.getByRole('button', { name: 'Agregar persona' }).click();
    await expect(page.locator('#name-error')).toHaveText('Revisá el nombre.');
    await expect(page.locator('#name')).toBeFocused();
    await expect(page.locator('#name')).toBeEnabled();
    await expect(page.locator('#name')).toHaveValue('María Núñez');
    await expect(page.locator('#email')).toHaveValue(email);
    await expect(page.locator('#phone')).toHaveValue('097680102');
});

test('si falla el GET posterior al alta el registro confirmado conserva el foco', async ({ page }) => {
    await ready(page);
    await page.route('**/api/people.php?*', route => route.abort('failed'));
    const email = address();
    await fill(page, email);
    await page.getByRole('button', { name: 'Agregar persona' }).click();
    await expect(page.locator('#retry-button')).toBeVisible();
    await expect(page.locator('.person-card').first()).toContainText(email);
    await expect(page.locator('.person-card').first()).toBeFocused();
    await expect(page.locator('#form-status')).toContainText('Persona agregada');
});

test('en móvil el nuevo primer registro queda enfocado y a la vista', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await ready(page);
    const email = address();
    await fill(page, email);
    await page.getByRole('button', { name: 'Agregar persona' }).click();
    const first = page.locator('.person-card').first();
    await expect(first).toContainText(email);
    await expect(first).toBeFocused();
    await expect(first).toBeInViewport();
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
    await expect(first).toBeFocused();
    expect(await page.locator('.person-card[tabindex="0"]').count()).toBe(0);
});
