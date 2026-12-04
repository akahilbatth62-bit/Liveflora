const { test, expect, SHIPPING } = require('../fixtures/test');

test.describe('Cart and checkout', () => {
  test('a guest who clicks "Add to cart" is sent to log in first', async ({ page, productPage }) => {
    await productPage.open('golden-pothos');
    await productPage.addToCartButton.click();
    await expect(page).toHaveURL(/\/login/);
  });

  test('add to cart, change quantity and remove', async ({ api, loginAs, productPage, cartPage }) => {
    const user = await api.registerCustomer();
    await loginAs(user.token);

    await productPage.open('golden-pothos');
    await productPage.addToCart(2);
    await expect(productPage.success).toContainText('Added 2');
    await expect(productPage.cartCount).toHaveText('2');

    await cartPage.open();
    const pothos = cartPage.item('Golden Pothos');
    await pothos.increase();
    await expect(pothos.quantity).toHaveText('3');
    await expect(cartPage.cartCount).toHaveText('3');

    await pothos.remove();
    await expect(cartPage.empty).toBeVisible();
    await expect(cartPage.cartCount).toHaveText('0');
  });

  test('cannot add more than the available stock', async ({ api, loginAs, productPage, cartPage }) => {
    await api.setStock('glass-plant-mister', 4);
    const user = await api.registerCustomer();
    await loginAs(user.token);

    await productPage.open('glass-plant-mister');
    await productPage.addToCart(4);
    await expect(productPage.cartCount).toHaveText('4');

    await cartPage.open();
    await cartPage.item('Glass Plant Mister').increase();
    await expect(cartPage.error).toContainText('Only 4');
    await expect(cartPage.item('Glass Plant Mister').quantity).toHaveText('4');
  });

  test('checkout places an order, shows confirmation and decreases stock', async ({
    api, loginAs, page, productPage, cartPage, checkoutPage, orderPage,
  }) => {
    const user = await api.registerCustomer();
    await loginAs(user.token);

    await productPage.open('monstera-deliciosa');
    const stockBefore = await productPage.availableStock();
    await productPage.addToCart(2);

    await cartPage.open();
    await cartPage.checkoutButton.click();
    await checkoutPage.fillShipping(SHIPPING);
    await checkoutPage.fillPayment();
    await checkoutPage.placeOrder();

    await expect(page).toHaveURL(/\/orders\/\d+\?confirmed=1/);
    await expect(orderPage.confirmation).toContainText('Thank you');
    await expect(orderPage.status).toHaveText('Placed');
    await expect(orderPage.cartCount).toHaveText('0');

    // Inventory is updated immediately.
    await productPage.open('monstera-deliciosa');
    expect(await productPage.availableStock()).toBe(stockBefore - 2);
  });

  test('a declined card shows an error and keeps the cart', async ({
    api, loginAs, productPage, cartPage, checkoutPage,
  }) => {
    const user = await api.registerCustomer();
    await loginAs(user.token);
    await productPage.open('aloe-vera');
    await productPage.addToCart(1);
    await expect(productPage.cartCount).toHaveText('1');

    await checkoutPage.goto('/checkout');
    await checkoutPage.fillShipping(SHIPPING);
    await checkoutPage.fillPayment({ cardNumber: '4000 0000 0000 0002' });
    await checkoutPage.placeOrder();

    await expect(checkoutPage.error).toContainText('declined');
    await cartPage.open();
    await expect(cartPage.item('Aloe Vera').row).toBeVisible();
  });

  test('a saved profile address pre-fills checkout', async ({ api, loginAs, page, productPage, checkoutPage }) => {
    const user = await api.registerCustomer();
    await loginAs(user.token);

    await page.goto('/profile');
    await page.getByTestId('profile-addressLine1').fill('77 Cactus Court');
    await page.getByTestId('profile-city').fill('Phoenix');
    await page.getByTestId('profile-save').click();
    await expect(page.getByTestId('profile-status')).toHaveText('Profile saved.');

    await productPage.open('jade-plant');
    await productPage.addToCart(1);
    await expect(productPage.cartCount).toHaveText('1');
    await checkoutPage.goto('/checkout');
    await expect(checkoutPage.field('addressLine1')).toHaveValue('77 Cactus Court');
    await expect(checkoutPage.field('city')).toHaveValue('Phoenix');
  });
});

test('cart warns and blocks checkout when stock drops below the cart quantity', async ({
  api, loginAs, productPage, cartPage,
}) => {
  await api.setStock('zebra-haworthia', 10);
  const user = await api.registerCustomer();
  await loginAs(user.token);
  await productPage.open('zebra-haworthia');
  await productPage.addToCart(5);
  await expect(productPage.cartCount).toHaveText('5');

  await api.setStock('zebra-haworthia', 3); // e.g. an admin corrected the inventory
  await cartPage.open();
  await expect(cartPage.page.getByTestId('cart-stock-warning')).toHaveText('Only 3 left — please lower the quantity.');
  await expect(cartPage.checkoutButton).toBeDisabled();

  // Lowering the quantity is always allowed, and fixes the problem.
  const item = cartPage.item('Zebra Haworthia');
  await item.decrease();
  await item.decrease();
  await expect(item.quantity).toHaveText('3');
  await expect(cartPage.page.getByTestId('cart-stock-warning')).toHaveCount(0);
  await expect(cartPage.checkoutButton).toBeEnabled();
});
