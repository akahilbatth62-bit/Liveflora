const { api, prisma, resetDb, login, bearer, getProductByName, ADMIN, JANE } = require('./helpers');

beforeAll(() => resetDb());
afterAll(() => prisma.$disconnect());

describe('GET /api/products (catalog)', () => {
  it('returns a paginated list with totals', async () => {
    const res = await api().get('/api/products?limit=5');
    expect(res.status).toBe(200);
    expect(res.body.products).toHaveLength(5);
    expect(res.body.total).toBe(32);
    expect(res.body.totalPages).toBe(7);
    expect(res.body.products[0].category).toBeDefined();
  });

  it('filters by category slug', async () => {
    const res = await api().get('/api/products?category=succulents&limit=50');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(6);
    expect(res.body.products.every((p) => p.category.slug === 'succulents')).toBe(true);
  });

  it('searches name and description case-insensitively', async () => {
    const res = await api().get('/api/products?search=MONSTERA');
    expect(res.body.products.map((p) => p.name)).toEqual(['Monstera Deliciosa']);
  });

  it('filters by price range (in dollars) and sorts by price ascending', async () => {
    const res = await api().get('/api/products?minPrice=10&maxPrice=15&sort=price_asc&limit=50');
    const prices = res.body.products.map((p) => p.priceCents);
    expect(prices.length).toBeGreaterThan(0);
    expect(prices.every((c) => c >= 1000 && c <= 1500)).toBe(true);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });

  it('filters by care level and in-stock only', async () => {
    const res = await api().get('/api/products?careLevel=EXPERT&inStock=true&limit=50');
    expect(res.body.products.map((p) => p.name)).toEqual(['Calathea Orbifolia']); // Fiddle Leaf Fig is out of stock
  });

  it('returns 400 for an invalid filter value', async () => {
    const res = await api().get('/api/products?sort=cheapest&careLevel=SUPER_EASY');
    expect(res.status).toBe(400);
    expect(res.body.error.details.length).toBe(2);
  });

  it('fetches a single product by slug with care info', async () => {
    const res = await api().get('/api/products/snake-plant');
    expect(res.status).toBe(200);
    expect(res.body.product).toMatchObject({ name: 'Snake Plant', careLevel: 'EASY', sunlight: expect.any(String) });
  });

  it('returns 404 for an unknown product', async () => {
    expect((await api().get('/api/products/99999')).status).toBe(404);
  });

  it('lists the six categories', async () => {
    const res = await api().get('/api/categories');
    expect(res.body.categories.map((c) => c.name)).toEqual([
      'Indoor Plants', 'Outdoor Plants', 'Succulents', 'Tools', 'Soil & Fertilizer', 'Pots',
    ]);
  });
});

describe('Product management (admin only)', () => {
  const newProduct = {
    name: 'Bird of Paradise',
    description: 'Tropical showstopper with banana-like leaves.',
    priceCents: 7999,
    stock: 8,
    categoryId: 0, // set in beforeAll: ids change every time the DB is re-seeded
    careLevel: 'MODERATE',
    sunlight: 'Bright light',
    watering: 'Weekly',
  };

  beforeAll(async () => {
    newProduct.categoryId = (await prisma.category.findUnique({ where: { slug: 'indoor-plants' } })).id;
  });

  it('returns 401 when not logged in', async () => {
    expect((await api().post('/api/products').send(newProduct)).status).toBe(401);
  });

  it('returns 403 for a customer', async () => {
    const token = await login(JANE);
    expect((await api().post('/api/products').set(bearer(token)).send(newProduct)).status).toBe(403);
  });

  it('lets an admin create a product (201) with a generated slug', async () => {
    const token = await login(ADMIN);
    const res = await api().post('/api/products').set(bearer(token)).send(newProduct);
    expect(res.status).toBe(201);
    expect(res.body.product).toMatchObject({ slug: 'bird-of-paradise', stock: 8 });
  });

  it('returns 400 when the category does not exist', async () => {
    const token = await login(ADMIN);
    const res = await api().post('/api/products').set(bearer(token)).send({ ...newProduct, categoryId: 99999 });
    expect(res.status).toBe(400);
  });

  it('rejects invalid product data with 400', async () => {
    const token = await login(ADMIN);
    const res = await api()
      .post('/api/products')
      .set(bearer(token))
      .send({ ...newProduct, priceCents: -5, stock: 1.5 });
    expect(res.status).toBe(400);
  });

  it('lets an admin update stock and price with PATCH', async () => {
    const token = await login(ADMIN);
    const product = await getProductByName('Snake Plant');
    const res = await api()
      .patch(`/api/products/${product.id}`)
      .set(bearer(token))
      .send({ stock: 99, priceCents: 3199 });
    expect(res.status).toBe(200);
    expect(res.body.product).toMatchObject({ stock: 99, priceCents: 3199 });
  });

  it('deletes a product but keeps order history (order item keeps its snapshot)', async () => {
    const token = await login(ADMIN);
    const product = await getProductByName('Echeveria Elegans'); // appears in a seeded order
    const res = await api().delete(`/api/products/${product.id}`).set(bearer(token));
    expect(res.status).toBe(204);

    expect((await api().get(`/api/products/${product.id}`)).status).toBe(404);
    const item = await prisma.orderItem.findFirst({ where: { productName: 'Echeveria Elegans' } });
    expect(item).toMatchObject({ productId: null, quantity: 3 });
  });

  it('returns 404 when deleting a product that does not exist', async () => {
    const token = await login(ADMIN);
    expect((await api().delete('/api/products/99999').set(bearer(token))).status).toBe(404);
  });
});
