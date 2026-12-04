const {
  api, prisma, resetDb, login, bearer, getProductByName, checkoutBody, validPayment, ADMIN, JANE, SAM,
} = require('./helpers');

let token;
beforeEach(async () => {
  await resetDb({ withOrders: false });
  token = await login(JANE);
});
afterAll(() => prisma.$disconnect());

async function addToCart(name, quantity, as = token) {
  const product = await getProductByName(name);
  const res = await api().post('/api/cart/items').set(bearer(as)).send({ productId: product.id, quantity });
  expect(res.status).toBe(201);
  return product;
}
const checkout = (body = checkoutBody, as = token) => api().post('/api/orders').set(bearer(as)).send(body);

describe('POST /api/orders (checkout)', () => {
  it('creates an order, decreases stock and empties the cart', async () => {
    const monstera = await addToCart('Monstera Deliciosa', 2); // stock 25
    const res = await checkout();

    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ status: 'PLACED', paymentLast4: '4242', totalCents: 9998 });
    expect(res.body.order.items[0]).toMatchObject({ productName: 'Monstera Deliciosa', quantity: 2 });

    expect((await getProductByName('Monstera Deliciosa')).stock).toBe(monstera.stock - 2);
    expect((await api().get('/api/cart').set(bearer(token))).body.items).toHaveLength(0);
  });

  it('returns 400 when the cart is empty', async () => {
    expect((await checkout()).status).toBe(400);
  });

  it('returns 402 for a declined card and leaves stock untouched', async () => {
    const monstera = await addToCart('Monstera Deliciosa', 1);
    const res = await checkout({ ...checkoutBody, payment: { ...validPayment, cardNumber: '4000 0000 0000 0002' } });
    expect(res.status).toBe(402);
    expect((await getProductByName('Monstera Deliciosa')).stock).toBe(monstera.stock);
  });

  it('returns 400 for an invalid (Luhn) card number or missing address', async () => {
    await addToCart('Monstera Deliciosa', 1);
    const badCard = await checkout({ ...checkoutBody, payment: { ...validPayment, cardNumber: '4242424242424241' } });
    expect(badCard.status).toBe(400);
    const noAddress = await checkout({ payment: validPayment, shipping: { name: 'Jane' } });
    expect(noAddress.status).toBe(400);
  });

  it('rolls back the WHOLE order if any item went out of stock (transaction)', async () => {
    const snake = await addToCart('Snake Plant', 1);
    const pearls = await addToCart('String of Pearls', 2);
    // Someone else buys the pearls between "add to cart" and "checkout".
    await prisma.product.update({ where: { id: pearls.id }, data: { stock: 1 } });

    const res = await checkout();
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/String of Pearls/);
    // Snake Plant stock was NOT decremented, because the transaction rolled back.
    expect((await getProductByName('Snake Plant')).stock).toBe(snake.stock);
    expect(await prisma.order.count()).toBe(0);
  });

  it('never oversells when two customers race for the last items', async () => {
    const samToken = await login(SAM);
    await addToCart('String of Pearls', 2, token); // stock is exactly 2
    await addToCart('String of Pearls', 2, samToken);

    const results = await Promise.all([checkout(checkoutBody, token), checkout(checkoutBody, samToken)]);
    const statuses = results.map((r) => r.status).sort();

    expect(statuses).toEqual([201, 409]);
    expect((await getProductByName('String of Pearls')).stock).toBe(0);
  });

  it('can save the shipping address to the profile', async () => {
    await addToCart('Snake Plant', 1);
    await checkout({ ...checkoutBody, saveAddress: true, shipping: { ...checkoutBody.shipping, city: 'Eugene' } });
    const me = await api().get('/api/auth/me').set(bearer(token));
    expect(me.body.user.city).toBe('Eugene');
  });
});

describe('Order history and tracking', () => {
  it('lists only my own orders', async () => {
    await addToCart('Snake Plant', 1);
    await checkout();
    const samsOrders = await api().get('/api/orders').set(bearer(await login(SAM)));
    expect(samsOrders.body.orders).toHaveLength(0);

    const mine = await api().get('/api/orders').set(bearer(token));
    expect(mine.body.orders).toHaveLength(1);
  });

  it("returns 404 (not 403) for another customer's order", async () => {
    await addToCart('Snake Plant', 1);
    const { body } = await checkout();
    const res = await api().get(`/api/orders/${body.order.id}`).set(bearer(await login(SAM)));
    expect(res.status).toBe(404);
  });

  it('lets an admin view any order', async () => {
    await addToCart('Snake Plant', 1);
    const { body } = await checkout();
    const res = await api().get(`/api/orders/${body.order.id}`).set(bearer(await login(ADMIN)));
    expect(res.status).toBe(200);
    expect(res.body.order.user.email).toBe(JANE.email);
  });

  it('lets a customer cancel a PLACED order, which restores stock', async () => {
    const snake = await addToCart('Snake Plant', 3);
    const { body } = await checkout();
    const res = await api().post(`/api/orders/${body.order.id}/cancel`).set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe('CANCELLED');
    expect((await getProductByName('Snake Plant')).stock).toBe(snake.stock);
  });

  it('does not let a customer cancel once the order is PROCESSING (409)', async () => {
    await addToCart('Snake Plant', 1);
    const { body } = await checkout();
    await prisma.order.update({ where: { id: body.order.id }, data: { status: 'PROCESSING' } });
    const res = await api().post(`/api/orders/${body.order.id}/cancel`).set(bearer(token));
    expect(res.status).toBe(409);
  });
});
