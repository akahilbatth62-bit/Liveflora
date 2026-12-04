const { test, expect, ADMIN, uniqueEmail } = require('../fixtures/test');

test.describe('Authentication', () => {
  test('a visitor can sign up, is logged in, and can log out', async ({ page, registerPage }) => {
    await registerPage.open();
    await registerPage.register({ name: 'Rosa Bloom', email: uniqueEmail('rosa'), password: 'Garden2024' });

    await expect(page).toHaveURL(/\/shop/);
    await expect(registerPage.navProfile).toHaveText('Hi, Rosa');

    await registerPage.logout();
    await expect(registerPage.navLogin).toBeVisible();
  });

  test('sign up shows validation errors for a weak password', async ({ page, registerPage }) => {
    await registerPage.open();
    await registerPage.register({ name: 'Weak', email: uniqueEmail('weak'), password: 'password' });
    await expect(registerPage.error).toContainText('number');
    await expect(page).toHaveURL(/\/register/);
  });

  test('login with a wrong password shows an error and stays logged out', async ({ loginPage }) => {
    await loginPage.open();
    await loginPage.login(ADMIN.email, 'WrongPass1');
    await expect(loginPage.error).toHaveText('Invalid email or password');
    await expect(loginPage.navLogin).toBeVisible();
  });

  test('admin login lands on the admin dashboard', async ({ page, loginPage }) => {
    await loginPage.open();
    await loginPage.login(ADMIN.email, ADMIN.password);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });
});
