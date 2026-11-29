const { test, expect } = require('@playwright/test');

async function ready(page) {
    await page.goto('/');
    await expect(page.locator('#save-button')).toBeEnabled();
    await expect(page.locator('#people-list')).toHaveAttribute('aria-busy', 'false');
}
function address() {
    return 'feedback-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '@example.com';
}
async function expectClear(page, field) {
    await expect(page.locator('#' + field + '-error')).toBeEmpty();
    await expect(page.locator('#' + field + '-error')).toBeHidden();
    await expect(page.locator('#' + field)).not.toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#' + field)).not.toHaveClass(/is-invalid/);
    await expect(page.locator('#' + field + '-help')).toBeVisible();
    await expect(page.locator('#' + field)).toHaveAttribute('aria-describedby', field + '-help');
}

test('cada error local describe la causa y reemplaza la ayuda sin perder otros campos', async ({ page }) => {
    await ready(page);
    let posts = 0;
    page.on('request', request => {
        if (request.url().includes('/api/people.php') && request.method() === 'POST') posts++;
    });
    const cases = [
        { name: '   ', email: '', phone: '', fields: {
            name: 'Ingresá tu nombre.', email: 'Ingresá un email.'
        } },
        { name: 'Ana3', email: 'ana.example.com', phone: '+59897680102', fields: {
            name: 'El nombre solo puede contener letras y espacios.',
            email: 'Ingresá un email con formato válido, por ejemplo nombre@ejemplo.com.',
            phone: 'El teléfono debe tener exactamente 9 dígitos y comenzar con 09, sin espacios, guiones ni +598.'
        } },
        { name: 'María Núñez', email: 'ana perez@example.com', phone: '', fields: {
            email: 'El email no puede contener espacios, tabulaciones ni saltos de línea.'
        } },
        { name: 'María Núñez', email: 'josé@example.com', phone: '', fields: {
            email: 'Este formulario no admite direcciones de email con caracteres internacionales.'
        } }
    ];
    for (const data of cases) {
        for (const field of ['name', 'email', 'phone']) await page.locator('#' + field).fill(data[field]);
        await page.locator('#save-button').click();
        await expect(page.locator('#form-status')).toHaveText(
            'Revisá los campos indicados para agregar la persona. ' + Object.values(data.fields).join(' '));
        await expect(page.locator('#' + Object.keys(data.fields)[0])).toBeFocused();
        for (const field of ['name', 'email', 'phone']) {
            await expect(page.locator('#' + field)).toHaveValue(data[field]);
            if (data.fields[field]) {
                await expect(page.locator('#' + field + '-error')).toHaveText(data.fields[field]);
                await expect(page.locator('#' + field + '-error')).toBeVisible();
                await expect(page.locator('#' + field + '-help')).toBeHidden();
                await expect(page.locator('#' + field)).toHaveAttribute('aria-describedby', field + '-error');
            } else await expectClear(page, field);
        }
    }
    expect(posts).toBe(0);
});

test('corregir errores locales actualiza solo el campo editado sin solicitudes ni cambios de foco', async ({ page }) => {
    await ready(page);
    const requests = [];
    page.on('request', request => {
        if (request.url().includes('/api/people.php')) requests.push(request.method());
    });
    await page.locator('#name').fill('123');
    await page.locator('#email').fill('correo-invalido');
    await page.locator('#phone').fill('+59897680102');
    await page.locator('#save-button').click();
    await expect(page.locator('#name')).toBeFocused();
    await page.locator('#name').fill('María Núñez');
    await expectClear(page, 'name');
    await expect(page.locator('#name')).toBeFocused();
    await expect(page.locator('#email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#phone')).toHaveAttribute('aria-invalid', 'true');
    await page.locator('#phone').fill('');
    await expectClear(page, 'phone');
    await page.locator('#email').fill(address());
    await expectClear(page, 'email');
    await expect(page.locator('#form-status')).toBeEmpty();
    await expect(page.locator('#email')).toBeFocused();
    await expect(page.locator('#name')).toHaveValue('María Núñez');
    expect(requests).toEqual([]);
});

test('un campo corregido se revalida al salir sin anticipar errores en campos nuevos', async ({ page }) => {
    await ready(page);
    await page.locator('#name').fill('123');
    await page.locator('#email').fill(address());
    await expectClear(page, 'name');
    await page.locator('#save-button').click();
    await expect(page.locator('#name')).toHaveAttribute('aria-invalid', 'true');
    await page.locator('#name').fill('Ana');
    await expectClear(page, 'name');
    await page.locator('#name').fill('123');
    await expectClear(page, 'name');
    await page.locator('#email').focus();
    await expect(page.locator('#name-error')).toContainText('solo puede contener letras');
    await expect(page.locator('#name')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#email')).toBeFocused();
    await expect(page.locator('#form-status')).toContainText('Revisá los campos');
});

test('duplicados se retiran solo al cambiar el dato y se comprueban nuevamente al guardar', async ({ page }) => {
    await ready(page);
    const email = address();
    const phone = '09' + String(Date.now()).slice(-7);
    const token = await page.locator('meta[name="csrf-token"]').getAttribute('content');
    const seed = await page.request.post('/api/people.php', {
        headers: { 'X-CSRF-Token': token }, data: { name: 'Ana', email, phone }
    });
    expect(seed.status()).toBe(201);
    const requests = [];
    page.on('request', request => {
        if (request.url().includes('/api/people.php')) requests.push(request.method());
    });
    await page.locator('#name').fill('María');
    await page.locator('#email').fill(email);
    await page.locator('#phone').fill(phone);
    await page.locator('#save-button').click();
    await expect(page.locator('#email-error')).toHaveText('Este email ya está registrado.');
    await expect(page.locator('#phone-error')).toHaveText('Este teléfono ya está registrado.');
    await expect(page.locator('#email-error')).toBeVisible();
    await expect(page.locator('#phone-error')).toBeVisible();
    await expect(page.locator('#email-help')).toBeHidden();
    await expect(page.locator('#phone-help')).toBeHidden();
    await expect(page.locator('#email')).toHaveAttribute('aria-describedby', 'email-error');
    await expect(page.locator('#form-status')).toContainText('Este email ya está registrado. Este teléfono ya está registrado.');
    await expect(page.locator('#form-status')).not.toContainText('sin espacios');
    await expect(page.locator('#name')).toHaveValue('María');
    await expect(page.locator('#email')).toHaveValue(email);
    await expect(page.locator('#phone')).toHaveValue(phone);
    await page.locator('#email').fill(email.toUpperCase());
    await expect(page.locator('#email-error')).toContainText('ya está registrado');
    await page.locator('#email').fill(address());
    await expectClear(page, 'email');
    await expect(page.locator('#phone-error')).toContainText('ya está registrado');
    await expect(page.locator('#form-status')).not.toContainText('Este email ya está registrado.');
    await expect(page.locator('#form-status')).toContainText('Este teléfono ya está registrado.');
    await page.locator('#phone').fill('123');
    await expect(page.locator('#phone-error')).toContainText('9 dígitos');
    await page.locator('#phone').fill('');
    await expectClear(page, 'phone');
    await expect(page.locator('#form-status')).toBeEmpty();
    await page.locator('#email').fill(email);
    await page.locator('#name').focus();
    await expect(page.locator('#email-error')).toContainText('ya está registrado');
    expect(requests).toEqual(['POST']);
    await page.locator('#email').fill(address());
    await expectClear(page, 'email');
    await page.locator('#save-button').click();
    await expect(page.locator('#form-status')).toContainText('Persona agregada');
    await expect(page.locator('.person-card').first()).toBeFocused();
    expect(requests.filter(method => method === 'POST')).toHaveLength(2);
});

test('422 no desaparece por cambios que conservan el mismo valor normalizado', async ({ page }) => {
    await ready(page);
    await page.route('**/api/people.php', route => route.fulfill({
        status: 422, contentType: 'application/json',
        body: JSON.stringify({ error: {
            code: 'validation_failed', message: 'Revisá los campos indicados.',
            fields: { name: 'Revisá el nombre indicado por el servidor.' }
        } })
    }));
    await page.locator('#name').fill('María');
    await page.locator('#email').fill(address());
    await page.locator('#save-button').click();
    await expect(page.locator('#name-error')).toContainText('indicado por el servidor');
    await page.locator('#name').fill('  Mari\u0301a  ');
    await expect(page.locator('#name-error')).toContainText('indicado por el servidor');
    await page.locator('#name').fill('José');
    await expectClear(page, 'name');
    await expect(page.locator('#form-status')).toBeEmpty();
    await expect(page.locator('#name')).toBeFocused();
});

test('editar después de una falla de red conserva el aviso de guardado incierto', async ({ page }) => {
    await ready(page);
    await page.locator('#name').fill('123');
    await page.locator('#email').fill(address());
    await page.locator('#save-button').click();
    await page.locator('#name').fill('Ana');
    await expectClear(page, 'name');
    await page.route('**/api/people.php', route => route.abort('failed'));
    await page.locator('#save-button').click();
    await expect(page.locator('#form-status')).toContainText('No pudimos confirmar');
    await page.locator('#name').fill('José');
    await page.locator('#email').focus();
    await expect(page.locator('#form-status')).toContainText('No pudimos confirmar');
});
