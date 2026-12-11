// Tenancy as users see it: an organization and a project made in the UI, a project secret whose
// value never comes back, and a personal access token shown once.
const { test, expect, unique } = require('./support');

const submitIn = (scope) => scope.locator('form button[type="submit"]').click();

test('an organization, a project with a write-only secret', async ({ page, backend, signIn }) => {
    const alice = await backend.user('alice');
    await signIn(alice, 'view=projects');
    await expect(page.locator('.no-data')).toHaveText('No organization yet.');

    // the organization: its slug follows the name
    const name = unique('acme');
    await page.getByRole('button', { name: 'New organization' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('#field-name').fill(name);
    await expect(dialog.locator('#field-slug')).toHaveValue(name);
    await submitIn(dialog);
    await expect(dialog).toHaveCount(0);

    // a project in it, opened right away
    await page.click('.create-button');
    await dialog.locator('#field-name').fill('Product renders');
    await expect(dialog.locator('#field-slug')).toHaveValue('product-renders');
    await submitIn(dialog);
    const details = page.locator('.element-details');
    await expect(details).toContainText('product-renders');
    await expect(details).toContainText(name);
    await expect(details.locator('.quota-item')).toHaveCount(5);

    // a secret: stored, listed by name and version, its value never shown
    await details.getByRole('tab', { name: 'Secrets' }).click();
    await expect(details.locator('.no-data')).toHaveText('No secrets yet.');
    await details.locator('#field-name').fill('HF_TOKEN');
    await details.locator('#field-value').fill('hf_very_secret_value');
    await submitIn(details);
    const row = details.locator('tr', { hasText: 'HF_TOKEN' });
    await expect(row).toContainText('v1');
    await expect(row).toContainText('active');
    await expect(details).not.toContainText('hf_very_secret_value');

    // the owner is a member
    await details.getByRole('tab', { name: /Members/ }).click();
    await expect(details.locator('tr', { hasText: 'OWNER' })).toHaveCount(1);
});

test('a personal access token is shown once, then listed by its prefix', async ({ page, backend, signIn }) => {
    const bob = await backend.user('bob');
    await signIn(bob, 'view=settings');
    const tokens = page.locator('.settings-section', { hasText: 'Access tokens' });
    await expect(tokens.locator('.no-data')).toHaveText('No access tokens.');

    await tokens.getByRole('button', { name: 'New token' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('#field-name').fill('ci-pipeline');
    await submitIn(dialog);
    await expect(dialog).toContainText('This token is shown only once');
    const token = (await dialog.locator('pre.code-block').first().innerText()).trim();
    expect(token.length).toBeGreaterThan(20);

    // the token works against a scope-aware endpoint (jobs:read is a default scope of the form)
    const jobs = await page.request.get('/api/jobs?page=1&limit=1', { headers: { Authorization: `Bearer ${token}` } });
    expect(jobs.status()).toBe(200);

    await page.keyboard.press('Escape');
    const row = tokens.locator('tr', { hasText: 'ci-pipeline' });
    await expect(row).toContainText('active');
    await expect(row).not.toContainText(token);
});
