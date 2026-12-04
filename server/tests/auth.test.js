const { api, prisma, resetDb, login, bearer, JANE } = require('./helpers');

beforeAll(() => resetDb({ withOrders: false }));
afterAll(() => prisma.$disconnect());

describe('POST /api/auth/register', () => {
  it('creates a customer, returns a JWT and never exposes the password hash', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'New User', email: 'New.User@Example.com', password: 'secret123' });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email: 'new.user@example.com', role: 'CUSTOMER' });
    expect(res.body.user.passwordHash).toBeUndefined();

    const stored = await prisma.user.findUnique({ where: { email: 'new.user@example.com' } });
    expect(stored.passwordHash).not.toBe('secret123'); // stored hashed
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/); // bcrypt format
  });

  it('rejects a duplicate email with 409', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Jane Again', email: JANE.email, password: 'secret123' });
    expect(res.status).toBe(409);
  });

  it.each([
    [{ name: 'A', email: 'not-an-email', password: 'secret123' }, 'email'],
    [{ name: 'A', email: 'a@b.com', password: 'short1' }, 'password'],
    [{ name: 'A', email: 'a@b.com', password: 'nodigitshere' }, 'password'],
    [{ email: 'a@b.com', password: 'secret123' }, 'name'],
  ])('returns 400 with field details for invalid input %#', async (body, field) => {
    const res = await api().post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
  });

  it('ignores an attempt to self-register as ADMIN (mass assignment)', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Sneaky', email: 'sneaky@example.com', password: 'secret123', role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('CUSTOMER');
  });

  it('returns 400 for a malformed JSON body', async () => {
    const res = await api()
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"name": ');
    expect(res.status).toBe(400);
  });
});

describe('Request size limit', () => {
  it('returns 413 (not 500) for a body larger than 100kb', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'x'.repeat(150_000), email: 'big@example.com', password: 'secret123' });
    expect(res.status).toBe(413);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with valid credentials', async () => {
    const res = await api().post('/api/auth/login').send(JANE);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(JANE.email);
  });

  it('returns 401 with a generic message for a wrong password', async () => {
    const res = await api().post('/api/auth/login').send({ ...JANE, password: 'wrongpass1' });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  it('returns the same 401 for an unknown email (no user enumeration)', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'ghost@example.com', password: 'x1234567' });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });
});

describe('GET /api/auth/me and protected routes', () => {
  it('returns 401 without a token', async () => {
    expect((await api().get('/api/auth/me')).status).toBe(401);
  });

  it('returns 401 for a tampered token', async () => {
    const token = await login(JANE);
    const tampered = `${token.slice(0, -2)}xx`;
    expect((await api().get('/api/auth/me').set(bearer(tampered))).status).toBe(401);
  });

  it('returns the current user for a valid token', async () => {
    const token = await login(JANE);
    const res = await api().get('/api/auth/me').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: JANE.email, name: 'Jane Gardener' });
  });
});

describe('PUT /api/profile', () => {
  it('saves the shipping address but ignores role changes', async () => {
    const token = await login(JANE);
    const res = await api()
      .put('/api/profile')
      .set(bearer(token))
      .send({ addressLine1: '99 Orchid Ave', city: 'Seattle', role: 'ADMIN' });

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ addressLine1: '99 Orchid Ave', city: 'Seattle', role: 'CUSTOMER' });
  });
});
