const { test, expect } = require('@playwright/test');

test.use({ timezoneId: 'Asia/Tokyo' });

async function listResponse(page, person) {
    await page.route('**/api/people.php?*', route => route.fulfill({
        json: {
            data: [person],
            pagination: { page: 1, page_size: 8, total: 1, total_pages: 1 }
        }
    }));
    await page.goto('/');
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
}

test('fecha completa usa Uruguay aunque el navegador esté en otra zona, con cambio de año', async ({ page }) => {
    const timestamp = '2027-01-01T02:05:00.123456Z';
    await listResponse(page, {
        id: '9007199254740993', name: 'María Núñez', email: 'date@example.com',
        phone: null, created_at: timestamp
    });
    const date = page.locator('.person-date');
    await expect(date).toHaveAttribute('datetime', timestamp);
    await expect(date).toContainText('31');
    await expect(date).toContainText('2026');
    await expect(date).toContainText('23:05');
    await expect(page.locator('.person-avatar')).toHaveText('MN');
    await expect(page.locator('.person-phone')).toHaveText('Sin teléfono');
});

test('los textos de una respuesta API no se interpretan como HTML', async ({ page }) => {
    const content = '<img src=x onerror="window.unexpectedMarkup=true">';
    await listResponse(page, {
        id: '1', name: 'Ana', email: content, phone: null,
        created_at: '2026-11-28T12:00:00.000000Z'
    });
    await expect(page.locator('.person-email')).toHaveText(content);
    await expect(page.locator('#people-list img')).toHaveCount(0);
    expect(await page.evaluate(() => window.unexpectedMarkup)).toBeUndefined();
});
