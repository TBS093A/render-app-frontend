// Credits as users see them: an admin grant shows up in the balance and the ledger.
const { test, expect } = require('./support');

async function admin(request) {
    const response = await request.post('/api/token', { form: { username: 'admin', password: 'e2e-admin' } });
    expect(response.ok()).toBeTruthy();
    const { access_token: token } = await response.json();
    return { headers: { Authorization: `Bearer ${token}` } };
}

test('a grant raises the balance and is listed in the ledger', async ({ page, request, backend, signIn }) => {
    const alice = await backend.user('alice');
    const { id } = await backend.get(alice, '/users/me');
    const root = await admin(request);
    const grant = await request.post(`/api/admin/users/${id}/credits`, {
        headers: root.headers,
        data: { amount: '12.5', note: 'welcome pack' },
    });
    expect(grant.status()).toBe(201);

    await signIn(alice, 'view=credits');
    await expect(page.getByTestId('credit-balance')).toHaveText('12.5 credits');
    await expect(page.locator('.settings-section', { hasText: 'Prices' })).toContainText('GPU hour');

    const row = page.locator('.item-row', { hasText: 'GRANT' });
    await expect(row).toContainText('12.5');
    await row.click();
    await expect(page.locator('.element-details')).toContainText('welcome pack');

    await page.locator('.status-filter').selectOption('USAGE');
    await expect(page.locator('.no-data')).toHaveText('No USAGE lines.');
});
