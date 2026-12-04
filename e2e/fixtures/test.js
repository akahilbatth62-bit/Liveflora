// Custom Playwright fixtures. `test` here is Playwright's test function
// extended with our page objects and an API helper, so every spec can just
// ask for what it needs: test('...', async ({ catalogPage, api }) => { ... }).
const base = require('@playwright/test');
const { API_URL } = require('../../playwright.config');
const { LoginPage, RegisterPage } = require('../pages/AuthPages');
const { CatalogPage, ProductPage, CartPage, CheckoutPage, OrderPage } = require('../pages/ShopPages');
const { AdminDashboardPage, AdminProductsPage, AdminOrdersPage, AdminUsersPage } = require('../pages/AdminPages');

const ADMIN = { email: 'admin@liveflora.com', password: 'Admin123!' };
const SHIPPING = {
  name: 'E2E Tester',
  addressLine1: '1 Test Street',
  city: 'Testville',
  state: 'CA',
  postalCode: '90001',
  country: 'United States',
};

let counter = 0;
// Unique per test run so tests never collide on "email already exists".
const uniqueEmail = (prefix = 'user') => `${prefix}.${Date.now()}.${counter++}@e2e.test`;

/**
 * Talks to the API directly. Used to ARRANGE test data quickly (create a user,
 * place an order) so each UI test only exercises the journey it is about.
 */
function createApi(request) {
  const call = async (method, path, { token, data } = {}) => {
    const res = await request.fetch(`${API_URL}${path}`, {
      method,
      data,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const body = res.status() === 204 ? null : await res.json();
    if (!res.ok()) throw new Error(`${method} ${path} -> ${res.status()} ${JSON.stringify(body)}`);
    return body;
  };

  return {
    call,
    async registerCustomer(overrides = {}) {
      const user = { name: 'E2E Customer', email: uniqueEmail(), password: 'Password123', ...overrides };
      const { token } = await call('POST', '/auth/register', { data: user });
      return { ...user, token };
    },
    async adminToken() {
      return (await call('POST', '/auth/login', { data: ADMIN })).token;
    },
    async product(slug) {
      return (await call('GET', `/products/${slug}`)).product;
    },
    async placeOrder(token, slug, quantity = 1) {
      const product = await this.product(slug);
      await call('POST', '/cart/items', { token, data: { productId: product.id, quantity } });
      const { order } = await call('POST', '/orders', {
        token,
        data: { shipping: SHIPPING, payment: { cardNumber: '4242424242424242', expiry: '12/30', cvc: '123' } },
      });
      return order;
    },
    async updateProduct(slug, data) {
      const product = await this.product(slug);
      await call('PATCH', `/products/${product.id}`, { token: await this.adminToken(), data });
    },
    async setStock(slug, stock) {
      await this.updateProduct(slug, { stock });
    },
  };
}

const test = base.test.extend({
  api: async ({ request }, use) => use(createApi(request)),

  // Logs a browser session in by putting a token in localStorage (much faster
  // than clicking through the login form in every test).
  loginAs: async ({ page }, use) => {
    await use(async (token) => {
      await page.goto('/');
      await page.evaluate((t) => localStorage.setItem('liveflora_token', t), token);
    });
  },

  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  registerPage: async ({ page }, use) => use(new RegisterPage(page)),
  catalogPage: async ({ page }, use) => use(new CatalogPage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  checkoutPage: async ({ page }, use) => use(new CheckoutPage(page)),
  orderPage: async ({ page }, use) => use(new OrderPage(page)),
  dashboardPage: async ({ page }, use) => use(new AdminDashboardPage(page)),
  adminProductsPage: async ({ page }, use) => use(new AdminProductsPage(page)),
  adminOrdersPage: async ({ page }, use) => use(new AdminOrdersPage(page)),
  adminUsersPage: async ({ page }, use) => use(new AdminUsersPage(page)),
});

module.exports = { test, expect: base.expect, ADMIN, SHIPPING, uniqueEmail };
