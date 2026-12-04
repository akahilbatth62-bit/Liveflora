// Shared helpers so each test reads like a short story, not setup boilerplate.
const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/db');
const { seed } = require('../prisma/seed');

const api = () => request(app);

const ADMIN = { email: 'admin@liveflora.com', password: 'Admin123!' };
const JANE = { email: 'jane@example.com', password: 'Customer123!' };
const SAM = { email: 'sam@example.com', password: 'Customer123!' };

// Put the DB into a known state. Called in beforeEach/beforeAll so tests
// never depend on what a previous test did (test isolation).
async function resetDb(options) {
  return seed(prisma, options);
}

async function login({ email, password }) {
  const res = await api().post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`Login failed for ${email}: ${res.status}`);
  return res.body.token;
}

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

async function getProductByName(name) {
  return prisma.product.findFirstOrThrow({ where: { name } });
}

const validShipping = {
  name: 'Jane Gardener',
  addressLine1: '12 Fern Street',
  city: 'Portland',
  state: 'OR',
  postalCode: '97201',
  country: 'United States',
};
const validPayment = { cardNumber: '4242 4242 4242 4242', expiry: '12/30', cvc: '123' };
const checkoutBody = { shipping: validShipping, payment: validPayment };

module.exports = {
  api,
  prisma,
  resetDb,
  login,
  bearer,
  getProductByName,
  ADMIN,
  JANE,
  SAM,
  validShipping,
  validPayment,
  checkoutBody,
};
