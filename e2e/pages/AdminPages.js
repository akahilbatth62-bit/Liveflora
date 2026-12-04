const { BasePage } = require('./BasePage');

class AdminDashboardPage extends BasePage {
  constructor(page) {
    super(page);
    this.totalSales = page.getByTestId('stat-sales');
    this.orderCount = page.getByTestId('stat-orders');
    this.lowStockItems = page.getByTestId('low-stock-item');
  }

  async open() {
    await this.goto('/admin');
    await this.totalSales.waitFor();
  }
}

class AdminProductsPage extends BasePage {
  constructor(page) {
    super(page);
    this.search = page.getByTestId('admin-product-search');
    this.status = page.getByTestId('admin-status');
    this.newProductButton = page.getByTestId('new-product');
  }

  async open() {
    await this.goto('/admin/products');
    await this.page.getByTestId('admin-product-row').first().waitFor();
  }

  row(name) {
    return this.page.locator(`[data-testid="admin-product-row"][data-product-name="${name}"]`);
  }

  async updateStock(name, stock) {
    await this.search.fill(name);
    const row = this.row(name);
    await row.getByTestId('admin-stock-input').fill(String(stock));
    await row.getByTestId('admin-save-product').click();
  }

  async updatePrice(name, price) {
    await this.search.fill(name);
    const row = this.row(name);
    await row.getByTestId('admin-price-input').fill(String(price));
    await row.getByTestId('admin-save-product').click();
  }

  async createProduct({ name, description, price, stock, category }) {
    await this.newProductButton.click();
    await this.page.getByTestId('pf-name').fill(name);
    await this.page.getByTestId('pf-description').fill(description);
    await this.page.getByTestId('pf-price').fill(String(price));
    await this.page.getByTestId('pf-stock').fill(String(stock));
    await this.page.getByTestId('pf-category').selectOption({ label: category });
    await this.page.getByTestId('pf-submit').click();
  }
}

class AdminOrdersPage extends BasePage {
  constructor(page) {
    super(page);
    this.status = page.getByTestId('admin-status');
  }

  async open() {
    await this.goto('/admin/orders');
    await this.page.getByTestId('admin-order-row').first().waitFor();
  }

  row(orderId) {
    return this.page.locator(`[data-testid="admin-order-row"][data-order-id="${orderId}"]`);
  }

  async setStatus(orderId, label) {
    if (label === 'Cancelled') this.page.once('dialog', (d) => d.accept());
    await this.row(orderId).getByTestId('admin-order-status-select').selectOption({ label });
  }
}

class AdminUsersPage extends BasePage {
  constructor(page) {
    super(page);
    this.status = page.getByTestId('admin-status');
  }

  async open() {
    await this.goto('/admin/users');
    await this.page.getByTestId('admin-user-row').first().waitFor();
  }

  row(email) {
    return this.page.locator(`[data-testid="admin-user-row"][data-email="${email}"]`);
  }

  async addUser({ name, email, password, role = 'Customer' }) {
    await this.page.getByTestId('nu-name').fill(name);
    await this.page.getByTestId('nu-email').fill(email);
    await this.page.getByTestId('nu-password').fill(password);
    await this.page.getByTestId('nu-role').selectOption({ label: role });
    await this.page.getByTestId('nu-submit').click();
  }

  async changeRole(email, label) {
    await this.row(email).getByTestId('user-role-select').selectOption({ label });
  }
}

module.exports = { AdminDashboardPage, AdminProductsPage, AdminOrdersPage, AdminUsersPage };
