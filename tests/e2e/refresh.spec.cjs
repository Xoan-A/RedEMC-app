const { test, expect } = require('@playwright/test');

function rows(number, page = 1) {
    return Array.from({ length: 8 }, (_, index) => ({
        id: String(page * 100 + number * 10 + index),
        name: 'Ana',
        email: 'person-' + number + '-' + page + '-' + index + '@example.com',
        phone: null,
        created_at: '2026-11-27T12:00:00.000000Z'
    }));
}
async function activity(page, hidden, focused) {
    await page.evaluate(({ hidden, focused }) => {
        window.testActivity = { hidden, focused };
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event(focused ? 'focus' : 'blur'));
    }, { hidden, focused });
}
async function prepare(page, respond) {
    await page.clock.install({ time: new Date('2026-11-27T15:00:00Z') });
    await page.clock.pauseAt(new Date('2026-11-27T15:01:00Z'));
    // Deterministic OS/tab activity simulation; element focus remains native.
    await page.addInitScript(() => {
        window.testActivity = { hidden: false, focused: true };
        Object.defineProperty(document, 'hidden', { get: () => window.testActivity.hidden });
        document.hasFocus = () => window.testActivity.focused;
    });
    const state = { reads: 0 };
    await page.route('**/api/people.php?*', async route => {
        state.reads++;
        const current = Number(new URL(route.request().url()).searchParams.get('page'));
        if (respond && await respond(route, state, current)) return;
        await route.fulfill({ json: {
            data: rows(state.reads, current),
            pagination: { page: current, page_size: 8, total: 16, total_pages: 2 }
        } });
    });
    await page.goto('/');
    await expect(page.locator('#save-button')).toBeEnabled();
    await idle(page);
    return state;
}
async function idle(page) {
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
}
async function advance(page, state, count, milliseconds) {
    await page.clock.fastForward(milliseconds);
    await expect.poll(() => state.reads).toBe(count);
    await idle(page);
}

test('consulta cada 30 segundos activos, pausa oculta o sin foco y actualiza una vez al regresar', async ({ page }) => {
    const state = await prepare(page);
    expect(state.reads).toBe(1);
    await page.clock.fastForward(29999);
    expect(state.reads).toBe(1);
    await advance(page, state, 2, 1);
    await activity(page, true, false);
    await page.clock.fastForward(120000);
    expect(state.reads).toBe(2);
    await activity(page, false, true);
    await expect.poll(() => state.reads).toBe(3);
    await idle(page);
    await page.clock.fastForward(29999);
    expect(state.reads).toBe(3);
    await advance(page, state, 4, 1);
    await activity(page, false, false);
    await page.clock.fastForward(60000);
    expect(state.reads).toBe(4);
    await activity(page, false, true);
    await expect.poll(() => state.reads).toBe(5);
    await idle(page);
    // Repeated focus/visibility events are coalesced.
    await activity(page, false, true);
    expect(state.reads).toBe(5);
});

test('actualizar conserva página dos, formulario, foco y desplazamiento', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    // Isolate polling from Bootstrap's smooth focus scrolling during setup.
    // Native animation timing is not controlled by Playwright's paused clock.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const state = await prepare(page);
    await page.locator('#next-page').click();
    await expect(page.locator('#page-current')).toHaveText('2 / 2');
    await idle(page);
    await page.locator('#name').fill('José');
    await page.locator('#email').fill('pending@example.com');
    await page.clock.runFor(100);
    await page.evaluate(() => scrollTo({ top: 400, behavior: 'instant' }));
    await page.clock.runFor(100);
    const position = await page.evaluate(() => scrollY);
    await advance(page, state, 3, 30000);
    await expect(page.locator('#page-current')).toHaveText('2 / 2');
    await expect(page.locator('.person-card').first()).toContainText('person-3-2-0@example.com');
    await expect(page.locator('#name')).toHaveValue('José');
    await expect(page.locator('#email')).toHaveValue('pending@example.com');
    await expect(page.locator('#email')).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(position);
    expect(await page.locator('.person-card').count()).toBe(8);
});

test('regresar no superpone GET y el intervalo no interrumpe un POST en curso', async ({ page }) => {
    let releaseRead;
    let readGate;
    let saved = null;
    const state = await prepare(page, async (route, state, current) => {
        if (state.reads === 2) {
            readGate = new Promise(resolve => { releaseRead = resolve; });
            await readGate;
        }
        if (saved) {
            await route.fulfill({ json: {
                data: [saved, ...rows(state.reads, current).slice(0, 7)],
                pagination: { page: 1, page_size: 8, total: 17, total_pages: 3 }
            } });
            return true;
        }
        return false;
    });
    await page.clock.fastForward(30000);
    await expect.poll(() => state.reads).toBe(2);
    try {
        await page.clock.fastForward(10000);
        await activity(page, false, false);
        await activity(page, false, true);
        expect(state.reads).toBe(2);
    } finally {
        releaseRead();
    }
    await idle(page);
    let releasePost;
    const postGate = new Promise(resolve => { releasePost = resolve; });
    await page.route('**/api/people.php', async route => {
        await postGate;
        saved = { ...route.request().postDataJSON(), id: '999', created_at: '2026-11-27T12:00:00Z' };
        await route.fulfill({ status: 201, json: { data: saved } });
    });
    await page.clock.fastForward(29000);
    await page.locator('#name').fill('María');
    await page.locator('#email').fill('saved@example.com');
    await page.locator('#save-button').click();
    await expect(page.locator('#save-button')).toBeDisabled();
    try {
        await page.clock.fastForward(2000);
        expect(state.reads).toBe(2);
    } finally {
        releasePost();
    }
    await expect(page.locator('#form-status')).toContainText('Persona agregada');
    await idle(page);
    expect(state.reads).toBe(3);
    await expect(page.locator('.person-card').first()).toBeFocused();
    await advance(page, state, 4, 30000);
    await expect(page.locator('.person-card').first()).toBeFocused();
});

test('errores aplican espera creciente y 429 respeta Retry-After aun al regresar', async ({ page }) => {
    const state = await prepare(page, async (route, state) => {
        if (state.reads === 2 || state.reads === 3) {
            await route.fulfill({
                status: state.reads === 2 ? 503 : 429,
                headers: state.reads === 3 ? { 'Retry-After': '120' } : {},
                json: { error: { code: 'unavailable', message: 'Esperá.', fields: {} } }
            });
            return true;
        }
        return false;
    });
    await advance(page, state, 2, 30000);
    await expect(page.locator('.person-card').first()).toContainText('person-1-1-0@example.com');
    await page.clock.fastForward(59999);
    expect(state.reads).toBe(2);
    await advance(page, state, 3, 1);
    await activity(page, true, false);
    await activity(page, false, true);
    expect(state.reads).toBe(3);
    await page.clock.fastForward(119999);
    expect(state.reads).toBe(3);
    await advance(page, state, 4, 1);
    await expect(page.locator('#list-message')).toBeEmpty();
    await advance(page, state, 5, 30000);
});

test('429 de POST conserva datos y no reenvía automáticamente', async ({ page }) => {
    const state = await prepare(page);
    let posts = 0;
    await page.route('**/api/people.php', route => {
        posts++;
        return route.fulfill({
            status: 429, headers: { 'Retry-After': '45' },
            json: { error: { code: 'rate_limited', message: 'Esperá.', fields: {} } }
        });
    });
    await page.locator('#name').fill('María');
    await page.locator('#email').fill('pending@example.com');
    await page.locator('#save-button').click();
    await expect(page.locator('#form-status')).toContainText('Esperá 45 segundos');
    await expect(page.locator('#save-button')).toBeEnabled();
    await advance(page, state, 2, 30000);
    await expect(page.locator('#name')).toHaveValue('María');
    await expect(page.locator('#email')).toHaveValue('pending@example.com');
    await expect(page.locator('#form-status')).toContainText('Esperá 45 segundos');
    expect(posts).toBe(1);
});

test('si una tarjeta enfocada sale de la página el foco queda en el título sin desplazar la vista', async ({ page }) => {
    const state = await prepare(page);
    await page.locator('.person-card').first().evaluate(card => {
        card.tabIndex = -1;
        card.focus();
    });
    const position = await page.evaluate(() => scrollY);
    await advance(page, state, 2, 30000);
    await expect(page.locator('#list-title')).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(position);
});
