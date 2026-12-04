const { test, expect } = require('../fixtures/test');

test.describe('Order history and tracking', () => {
  test('customer sees the order in their history and can track it', async ({ api, loginAs, page, orderPage }) => {
    const user = await api.registerCustomer();
    const order = await api.placeOrder(user.token, 'zz-plant', 1);
    await loginAs(user.token);

    await page.goto('/orders');
    await expect(page.getByTestId('order-row')).toHaveCount(1);
    await page.getByTestId('order-view').click();

    await expect(page).toHaveURL(new RegExp(`/orders/${order.id}$`));
    await expect(orderPage.currentStep).toContainText('Placed');
    await expect(orderPage.items).toContainText(['ZZ Plant']);
  });

  test('customer can cancel a placed order and the stock is restored', async ({ api, loginAs, orderPage }) => {
    const before = (await api.product('peace-lily')).stock;
    const user = await api.registerCustomer();
    const order = await api.placeOrder(user.token, 'peace-lily', 2);
    expect((await api.product('peace-lily')).stock).toBe(before - 2);

    await loginAs(user.token);
    await orderPage.open(order.id);
    await orderPage.cancel();

    await expect(orderPage.status).toHaveText('Cancelled');
    await expect(orderPage.cancelButton).toBeHidden();
    expect((await api.product('peace-lily')).stock).toBe(before);
  });

  test("a customer cannot open another customer's order", async ({ api, loginAs, page }) => {
    const alice = await api.registerCustomer();
    const order = await api.placeOrder(alice.token, 'rosemary', 1);
    const bob = await api.registerCustomer();

    await loginAs(bob.token);
    await page.goto(`/orders/${order.id}`);
    await expect(page.getByRole('alert')).toHaveText('Order not found');
  });
});
