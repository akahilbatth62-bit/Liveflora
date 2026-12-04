const { api, prisma, resetDb, login, bearer, getProductByName, ADMIN, JANE } = require('./helpers');

let adminToken;
beforeEach(async () => {
  await resetDb();
  adminToken = await login(ADMIN);
});
afterAll(() => prisma.$disconnect());

const asAdmin = (req) => req.set(bearer(adminToken));
const orderWithStatus = (status) => prisma.order.findFirstOrThrow({ where: { status }, include: { items: true } });

describe('Admin permissions', () => {
  it.each([
    ['get', '/api/admin/dashboard'],
    ['get', '/api/admin/orders'],
    ['get', '/api/admin/users'],
    ['patch', '/api/admin/orders/1/status'],
  ])('%s %s returns 403 for customers and 401 for guests', async (method, url) => {
    const customer = await login(JANE);
    expect((await api()[method](url).set(bearer(customer))).status).toBe(403);
    expect((await api()[method](url)).status).toBe(401);
  });
});

describe('GET /api/admin/dashboard', () => {
  it('reports sales (excluding cancelled), order counts and low-stock alerts', async () => {
    const res = await asAdmin(api().get('/api/admin/dashboard'));
    expect(res.status).toBe(200);

    const valid = await prisma.order.findMany({ where: { status: { not: 'CANCELLED' } } });
    expect(res.body.totalSalesCents).toBe(valid.reduce((s, o) => s + o.totalCents, 0));
    expect(res.body.orderCount).toBe(5);
    expect(res.body.ordersByStatus.CANCELLED).toBe(1);
    expect(res.body.lowStock.map((p) => p.name)).toContain('Fiddle Leaf Fig');
    expect(res.body.lowStock.every((p) => p.stock <= 5)).toBe(true);
    expect(res.body.recentOrders).toHaveLength(5);
  });
});

describe('Admin order management', () => {
  it('lists all orders and filters by status', async () => {
    const all = await asAdmin(api().get('/api/admin/orders'));
    expect(all.body.orders).toHaveLength(5);
    const shipped = await asAdmin(api().get('/api/admin/orders?status=SHIPPED'));
    expect(shipped.body.orders).toHaveLength(1);
  });

  it('moves an order forward PLACED -> PROCESSING -> SHIPPED -> DELIVERED', async () => {
    const order = await orderWithStatus('PLACED');
    for (const status of ['PROCESSING', 'SHIPPED', 'DELIVERED']) {
      const res = await asAdmin(api().patch(`/api/admin/orders/${order.id}/status`)).send({ status });
      expect(res.status).toBe(200);
      expect(res.body.order.status).toBe(status);
    }
  });

  it('rejects an illegal transition (DELIVERED -> PLACED) with 409', async () => {
    const order = await orderWithStatus('DELIVERED');
    const res = await asAdmin(api().patch(`/api/admin/orders/${order.id}/status`)).send({ status: 'PLACED' });
    expect(res.status).toBe(409);
  });

  it('rejects an unknown status with 400', async () => {
    const order = await orderWithStatus('PLACED');
    const res = await asAdmin(api().patch(`/api/admin/orders/${order.id}/status`)).send({ status: 'LOST' });
    expect(res.status).toBe(400);
  });

  it('cancelling a PROCESSING order restores stock for each item', async () => {
    const order = await orderWithStatus('PROCESSING'); // Japanese Maple x1 + Pruning Shears x1
    const before = await getProductByName('Japanese Maple');
    const res = await asAdmin(api().patch(`/api/admin/orders/${order.id}/status`)).send({ status: 'CANCELLED' });
    expect(res.status).toBe(200);
    expect((await getProductByName('Japanese Maple')).stock).toBe(before.stock + 1);
  });

  it('cannot cancel a SHIPPED order', async () => {
    const order = await orderWithStatus('SHIPPED');
    const res = await asAdmin(api().patch(`/api/admin/orders/${order.id}/status`)).send({ status: 'CANCELLED' });
    expect(res.status).toBe(409);
  });

  it('returns 404 for a missing order', async () => {
    const res = await asAdmin(api().patch('/api/admin/orders/99999/status')).send({ status: 'SHIPPED' });
    expect(res.status).toBe(404);
  });
});

describe('Admin user management', () => {
  it('lists users without password hashes', async () => {
    const res = await asAdmin(api().get('/api/admin/users'));
    expect(res.status).toBe(200);
    expect(res.body.users).toHaveLength(3);
    expect(res.body.users.some((u) => 'passwordHash' in u)).toBe(false);
  });

  it('creates a user and can promote them to admin', async () => {
    const created = await asAdmin(api().post('/api/admin/users')).send({
      name: 'Helper', email: 'helper@liveflora.com', password: 'Helper123',
    });
    expect(created.status).toBe(201);
    expect(created.body.user.role).toBe('CUSTOMER');

    const promoted = await asAdmin(api().patch(`/api/admin/users/${created.body.user.id}/role`)).send({ role: 'ADMIN' });
    expect(promoted.status).toBe(200);
    expect(promoted.body.user.role).toBe('ADMIN');

    // The new admin can now access admin routes (role is read from the DB, not the old token).
    const helperToken = await login({ email: 'helper@liveflora.com', password: 'Helper123' });
    expect((await api().get('/api/admin/dashboard').set(bearer(helperToken))).status).toBe(200);
  });

  it('prevents an admin from demoting or deleting themselves', async () => {
    const me = await prisma.user.findUnique({ where: { email: ADMIN.email } });
    expect((await asAdmin(api().patch(`/api/admin/users/${me.id}/role`)).send({ role: 'CUSTOMER' })).status).toBe(400);
    expect((await asAdmin(api().delete(`/api/admin/users/${me.id}`))).status).toBe(400);
  });

  it('refuses to delete a user who has orders (409), deletes one who has none (204)', async () => {
    const jane = await prisma.user.findUnique({ where: { email: JANE.email } });
    expect((await asAdmin(api().delete(`/api/admin/users/${jane.id}`))).status).toBe(409);

    const fresh = await prisma.user.create({ data: { name: 'Temp', email: 'temp@x.com', passwordHash: 'x' } });
    expect((await asAdmin(api().delete(`/api/admin/users/${fresh.id}`))).status).toBe(204);
    expect(await prisma.user.findUnique({ where: { id: fresh.id } })).toBeNull();
  });

  it('a deleted user’s token stops working immediately', async () => {
    await api().post('/api/auth/register').send({ name: 'Gone', email: 'gone@x.com', password: 'secret123' });
    const goneToken = await login({ email: 'gone@x.com', password: 'secret123' });
    const gone = await prisma.user.findUnique({ where: { email: 'gone@x.com' } });
    await asAdmin(api().delete(`/api/admin/users/${gone.id}`));
    expect((await api().get('/api/auth/me').set(bearer(goneToken))).status).toBe(401);
  });
});
