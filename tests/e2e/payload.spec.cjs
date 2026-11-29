const { test, expect } = require('@playwright/test');

for (const representation of ['json', 'html']) {
    test('413 ' + representation + ' muestra rechazo claro sin perder datos ni reintentar', async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('#save-button')).toBeEnabled();
        await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
        let posts = 0;
        let reloads = 0;
        page.on('request', request => {
            if (request.method() === 'GET' && request.url().includes('/api/people.php?')) reloads++;
        });
        await page.route('**/api/people.php', async route => {
            if (route.request().method() !== 'POST') return route.continue();
            posts++;
            await route.fulfill({
                status: 413,
                contentType: representation === 'json' ? 'application/json' : 'text/html',
                body: representation === 'json'
                    ? JSON.stringify({ error: {
                        code: 'payload_too_large',
                        message: 'La solicitud supera el tamaño permitido.',
                        fields: {}
                    } })
                    : '<html><body>Content too large</body></html>'
            });
        });
        const email = 'large-' + Date.now() + '@example.com';
        await page.locator('#name').fill('María Núñez');
        await page.locator('#email').fill(email);
        await page.locator('#phone').fill('097680102');
        await page.getByRole('button', { name: 'Agregar persona' }).click();
        await expect(page.locator('#form-status')).toHaveText('La solicitud supera el tamaño permitido.');
        await expect(page.locator('#form-status')).toHaveClass(/is-error/);
        await expect(page.locator('#save-button')).toBeEnabled();
        await expect(page.locator('#name')).toHaveValue('María Núñez');
        await expect(page.locator('#email')).toHaveValue(email);
        await expect(page.locator('#phone')).toHaveValue('097680102');
        expect(posts).toBe(1);
        expect(reloads).toBe(0);
    });
}
