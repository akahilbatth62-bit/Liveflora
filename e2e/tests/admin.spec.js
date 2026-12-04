const { test, expect, uniqueEmail } = require('../fixtures/test');

test.describe('Admin', () => {
  test.beforeEach(async ({ api, loginAs }) => {
    await loginAs(await api.adminToken());
  });

  test('dashboard shows sales, orders and low-stock alerts', async ({ dashboardPage }) => {
    await dashboardPage.open();
    await expect(dashboardPage.totalSales).toContainText('$');
    await expect(dashboardPage.lowStockItems.filter({ hasText: 'Fiddle Leaf Fig' })).toContainText('0 left');
  });

  test('admin updates stock and the storefront reflects it', async ({ api, adminProductsPage, productPage }) => {
    await api.setStock('rubber-plant', 15); // arrange a known starting value
    await adminProductsPage.open();
    await adminProductsPage.updateStock('Rubber Plant', 2);
    await expect(adminProductsPage.status).toHaveText('Saved "Rubber Plant".');

    await productPage.open('rubber-plant');
    await expect(productPage.stockStatus).toHaveText('Only 2 left');
    await expect(productPage.stockCount).toHaveText('2 available');
  });

  test('admin updates a price', async ({ api, adminProductsPage, productPage }) => {
    await api.updateProduct('boxwood-shrub', { priceCents: 2499 });
    await adminProductsPage.open();
    await adminProductsPage.updatePrice('Boxwood Shrub', '27.50');
    await expect(adminProductsPage.status).toHaveText('Saved "Boxwood Shrub".');
    await productPage.open('boxwood-shrub');
    await expect(productPage.price).toHaveText('$27.50');
  });

  test('admin creates a product and customers can find it', async ({ adminProductsPage, catalogPage, page }) => {
    const name = `Venus Flytrap ${Date.now()}`; // unique, so the test can be re-run
    await adminProductsPage.open();
    await adminProductsPage.createProduct({
      name,
      description: 'A carnivorous plant that snaps shut on insects.',
      price: '18.00',
      stock: 9,
      category: 'Indoor Plants',
    });
    await expect(page).toHaveURL(/\/admin\/products$/);

    await catalogPage.open(`?search=${encodeURIComponent(name)}`);
    await expect(catalogPage.productNames).toHaveText([name]);
  });

  test('admin moves an order through statuses and the customer sees the progress', async ({
    api, adminOrdersPage, orderPage, loginAs,
  }) => {
    const customer = await api.registerCustomer();
    const order = await api.placeOrder(customer.token, 'english-lavender', 1);

    await adminOrdersPage.open();
    await adminOrdersPage.setStatus(order.id, 'Processing');
    await expect(adminOrdersPage.row(order.id).getByTestId('order-status')).toHaveText('Processing');
    await adminOrdersPage.setStatus(order.id, 'Shipped');
    await expect(adminOrdersPage.row(order.id).getByTestId('order-status')).toHaveText('Shipped');

    // Switch to the customer's view.
    await loginAs(customer.token);
    await orderPage.open(order.id);
    await expect(orderPage.status).toHaveText('Shipped');
    await expect(orderPage.currentStep).toContainText('Shipped');
    await expect(orderPage.cancelButton).toBeHidden(); // too late to cancel
  });

  test('admin cancels an order and stock is restored', async ({ api, adminOrdersPage }) => {
    const before = (await api.product('bigleaf-hydrangea')).stock;
    const customer = await api.registerCustomer();
    const order = await api.placeOrder(customer.token, 'bigleaf-hydrangea', 3);

    await adminOrdersPage.open();
    await adminOrdersPage.setStatus(order.id, 'Cancelled');
    await expect(adminOrdersPage.row(order.id).getByTestId('order-status')).toHaveText('Cancelled');
    expect((await api.product('bigleaf-hydrangea')).stock).toBe(before);
  });

  test('admin adds a user and promotes them to admin', async ({ adminUsersPage }) => {
    const email = uniqueEmail('staff');
    await adminUsersPage.open();
    await adminUsersPage.addUser({ name: 'New Staff', email, password: 'Staff12345' });
    await expect(adminUsersPage.status).toHaveText('User created.');

    await adminUsersPage.changeRole(email, 'Admin');
    await expect(adminUsersPage.status).toHaveText('Role updated.');
    await expect(adminUsersPage.row(email).getByTestId('user-role-select')).toHaveValue('ADMIN');
  });
});

test.describe('Permissions', () => {
  test('a customer cannot access the admin area', async ({ api, loginAs, page }) => {
    const user = await api.registerCustomer();
    await loginAs(user.token);
    await page.goto('/admin');
    await expect(page.getByTestId('forbidden')).toContainText('Access denied');
    await expect(page.getByTestId('nav-admin')).toHaveCount(0);
  });

  test('a guest is redirected to login from protected pages', async ({ page }) => {
    for (const path of ['/cart', '/orders', '/admin/products']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
    }
  });

  test('the API rejects a customer token on admin endpoints (403)', async ({ api }) => {
    const user = await api.registerCustomer();
    await expect(api.call('GET', '/admin/dashboard', { token: user.token })).rejects.toThrow('403');
    await expect(api.call('PATCH', '/products/1', { token: user.token, data: { stock: 1 } })).rejects.toThrow('403');
  });
});
