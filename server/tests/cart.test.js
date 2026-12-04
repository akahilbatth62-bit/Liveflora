const { api, prisma, resetDb, login, bearer, getProductByName, JANE, SAM } = require('./helpers');

let token;
beforeEach(async () => {
  await resetDb({ withOrders: false });
  token = await login(JANE);
});
afterAll(() => prisma.$disconnect());

const add = (productId, quantity) =>
  api().post('/api/cart/items').set(bearer(token)).send({ productId, quantity });

describe('Cart', () => {
  it('requires authentication', async () => {
    expect((await api().get('/api/cart')).status).toBe(401);
  });

  it('adds an item and calculates totals on the server', async () => {
    const pothos = await getProductByName('Golden Pothos'); // $19.99
    const res = await add(pothos.id, 2);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ itemCount: 2, subtotalCents: 3998, shippingCents: 599, totalCents: 4597 });
  });

  it('gives free shipping above $75', async () => {
    const maple = await getProductByName('Japanese Maple'); // $89.99
    const res = await add(maple.id, 1);
    expect(res.body.shippingCents).toBe(0);
  });

  it('adding the same product again increases quantity instead of duplicating', async () => {
    const pothos = await getProductByName('Golden Pothos');
    await add(pothos.id, 1);
    const res = await add(pothos.id, 2);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].quantity).toBe(3);
  });

  it('prevents adding more than the available stock (409)', async () => {
    const pearls = await getProductByName('String of Pearls'); // stock 2
    await add(pearls.id, 2);
    const res = await add(pearls.id, 1);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/Only 2/);
  });

  it('prevents adding an out-of-stock product (409)', async () => {
    const fig = await getProductByName('Fiddle Leaf Fig'); // stock 0
    expect((await add(fig.id, 1)).status).toBe(409);
  });

  it('returns 404 for a product that does not exist', async () => {
    expect((await add(99999, 1)).status).toBe(404);
  });

  it('updates quantity but not beyond stock', async () => {
    const calathea = await getProductByName('Calathea Orbifolia'); // stock 3
    await add(calathea.id, 1);
    const ok = await api().patch(`/api/cart/items/${calathea.id}`).set(bearer(token)).send({ quantity: 3 });
    expect(ok.status).toBe(200);
    expect(ok.body.items[0].quantity).toBe(3);

    const tooMany = await api().patch(`/api/cart/items/${calathea.id}`).set(bearer(token)).send({ quantity: 4 });
    expect(tooMany.status).toBe(409);
  });

  it('still allows lowering the quantity after stock dropped below it', async () => {
    const pothos = await getProductByName('Golden Pothos');
    await add(pothos.id, 5);
    await prisma.product.update({ where: { id: pothos.id }, data: { stock: 2 } });

    const stillTooMany = await api().patch(`/api/cart/items/${pothos.id}`).set(bearer(token)).send({ quantity: 4 });
    expect(stillTooMany.status).toBe(200); // decreasing is always allowed
    const increase = await api().patch(`/api/cart/items/${pothos.id}`).set(bearer(token)).send({ quantity: 5 });
    expect(increase.status).toBe(409);
  });

  it('returns 404 when updating an item that is not in the cart', async () => {
    const pothos = await getProductByName('Golden Pothos');
    const res = await api().patch(`/api/cart/items/${pothos.id}`).set(bearer(token)).send({ quantity: 1 });
    expect(res.status).toBe(404);
  });

  it('rejects a zero or negative quantity with 400', async () => {
    const pothos = await getProductByName('Golden Pothos');
    expect((await add(pothos.id, 0)).status).toBe(400);
  });

  it('removes an item', async () => {
    const pothos = await getProductByName('Golden Pothos');
    await add(pothos.id, 1);
    const res = await api().delete(`/api/cart/items/${pothos.id}`).set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(0);
  });

  it('persists per user: another user does not see my cart', async () => {
    const pothos = await getProductByName('Golden Pothos');
    await add(pothos.id, 1);

    // Logging in again (e.g. on another device) returns the same cart.
    const again = await api().get('/api/cart').set(bearer(await login(JANE)));
    expect(again.body.items).toHaveLength(1);

    const sams = await api().get('/api/cart').set(bearer(await login(SAM)));
    expect(sams.body.items).toHaveLength(0);
  });
});
