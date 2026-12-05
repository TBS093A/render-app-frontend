const { test, expect, unique, PASSWORD } = require('./support');

const fill = (page, name, value) => page.fill(`#field-${name}`, value);
const submit = (page) => page.click('form button[type="submit"]');

test('the dashboard needs a session', async ({ page }) => {
    await page.goto('/dashboard/');
    await expect(page).toHaveURL(/\/auth\/login\/?$/);
});

test('sign up, log out, a wrong password is refused, log in again', async ({ page }) => {
    const login = unique('ui');

    await page.goto('/auth/register/');
    await fill(page, 'login', login);
    await fill(page, 'email', `${login}@example.com`);
    await fill(page, 'password', PASSWORD);
    await fill(page, 'confirm', PASSWORD);
    await submit(page);
    await expect(page).toHaveURL(/\/dashboard\//);
    await expect(page.getByText('GPU Nodes').first()).toBeVisible();

    await page.getByText('Log Out').click();
    await expect(page).toHaveURL(/\/auth\/login\/?$/);

    await fill(page, 'username', login);
    await fill(page, 'password', `${PASSWORD}-wrong`);
    await submit(page);
    await expect(page.getByText('Incorrect username or password')).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/login\/?$/);

    await fill(page, 'password', PASSWORD);
    await submit(page);
    await expect(page).toHaveURL(/\/dashboard\//);
});
