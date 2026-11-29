const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { expectNoHorizontalOverflow } = require('./helpers/layout.cjs');

async function ready(page) {
    await page.goto('/');
    await expect(page.locator('#save-button')).toBeEnabled();
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
}
async function audit(page) {
    const form = page.getByRole('region', { name: 'Sumá una persona', exact: true });
    const list = page.getByRole('region', { name: 'Personas registradas', exact: true });
    await expect(form).toBeVisible();
    await expect(list).toBeVisible();
    const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
    expect(result.violations, JSON.stringify(result.violations, null, 2)).toEqual([]);
    await expect(form).toBeVisible();
    await expect(list).toBeVisible();
}

test('accesibilidad automatizada del formulario, errores y alta con recorrido de teclado', async ({ page }) => {
    await ready(page);
    await audit(page);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Ir al contenido' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
    await page.getByRole('textbox', { name: 'Nombre', exact: false }).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('textbox', { name: 'Email', exact: false })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('textbox', { name: 'Teléfono', exact: false })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Agregar persona' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#name')).toBeFocused();
    await audit(page);
    await page.locator('#name').fill('María Núñez');
    await page.locator('#email').fill('accessible-' + Date.now() + '@example.com');
    await page.locator('#phone').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator('.person-card').first()).toBeFocused();
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
    await audit(page);
});

test('accesibilidad con texto al 200 por ciento y ancho móvil', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await ready(page);
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await expectNoHorizontalOverflow(page);
    await page.locator('#name').focus();
    await page.locator('#email').fill('correo-invalido');
    await page.locator('#phone').fill('+59897680102');
    await page.locator('#save-button').click();
    await expect(page.locator('#name')).toBeFocused();
    await audit(page);
    await expectNoHorizontalOverflow(page);
    for (const field of ['name', 'email', 'phone']) {
        await expect(page.locator('#' + field)).toHaveAttribute('aria-describedby', field + '-error');
        await expect(page.locator('#' + field + '-help')).toBeHidden();
        await expect(page.locator('#' + field + '-error')).not.toBeEmpty();
    }
});
