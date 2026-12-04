const { BasePage } = require('./BasePage');

class CatalogPage extends BasePage {
  constructor(page) {
    super(page);
    this.searchInput = page.getByTestId('search-input');
    this.searchButton = page.getByTestId('search-button');
    this.categorySelect = page.getByTestId('filter-category');
    this.careSelect = page.getByTestId('filter-care');
    this.inStockCheckbox = page.getByTestId('filter-in-stock');
    this.minPrice = page.getByTestId('filter-min-price');
    this.maxPrice = page.getByTestId('filter-max-price');
    this.sortSelect = page.getByTestId('sort-select');
    this.resultCount = page.getByTestId('result-count');
    this.cards = page.getByTestId('product-card');
    this.productNames = page.getByTestId('product-name');
    this.productPrices = page.getByTestId('product-price');
    this.noResults = page.getByTestId('no-results');
  }

  async open(query = '') {
    await this.goto(`/shop${query}`);
    await this.resultCount.filter({ hasText: /product/ }).waitFor();
  }

  async search(term) {
    await this.searchInput.fill(term);
    await this.searchButton.click();
  }

  async filterByCategory(name) {
    await this.categorySelect.selectOption({ label: name });
  }

  async sortBy(label) {
    await this.sortSelect.selectOption({ label });
  }

  /** Prices of the visible cards, as numbers (e.g. "$12.99" -> 12.99). */
  async visiblePrices() {
    const texts = await this.productPrices.allTextContents();
    return texts.map((t) => Number(t.replace(/[^0-9.]/g, '')));
  }

  async openProduct(name) {
    await this.cards.filter({ hasText: name }).first().click();
  }
}

class ProductPage extends BasePage {
  constructor(page) {
    super(page);
    this.title = page.getByTestId('product-title');
    this.price = page.getByTestId('product-price');
    this.stockStatus = page.getByTestId('stock-status');
    this.stockCount = page.getByTestId('stock-count');
    this.careInfo = page.getByTestId('care-info');
    this.quantity = page.getByTestId('quantity-input');
    this.addToCartButton = page.getByTestId('add-to-cart');
    this.success = page.getByTestId('add-success');
    this.error = page.getByTestId('add-error');
  }

  async open(slug) {
    await this.goto(`/products/${slug}`);
    await this.title.waitFor();
  }

  async addToCart(quantity = 1) {
    await this.quantity.fill(String(quantity));
    await this.addToCartButton.click();
  }

  async availableStock() {
    const text = await this.stockCount.textContent();
    return Number(text.match(/\d+/)[0]);
  }
}

class CartPage extends BasePage {
  constructor(page) {
    super(page);
    this.items = page.getByTestId('cart-item');
    this.empty = page.getByTestId('cart-empty');
    this.error = page.getByTestId('cart-error');
    this.total = page.getByTestId('summary-total');
    this.checkoutButton = page.getByTestId('checkout-button');
  }

  async open() {
    await this.goto('/cart');
  }

  item(name) {
    const row = this.items.filter({ hasText: name });
    return {
      row,
      quantity: row.getByTestId('cart-item-qty'),
      increase: () => row.getByTestId('qty-increase').click(),
      decrease: () => row.getByTestId('qty-decrease').click(),
      remove: () => row.getByTestId('cart-remove').click(),
    };
  }
}

class CheckoutPage extends BasePage {
  constructor(page) {
    super(page);
    this.form = page.getByTestId('checkout-form');
    this.placeOrderButton = page.getByTestId('place-order');
    this.error = page.getByTestId('checkout-error');
  }

  field(name) {
    return this.page.getByTestId(`checkout-${name}`);
  }

  async fillShipping(address) {
    for (const [key, value] of Object.entries(address)) {
      await this.field(key).fill(value);
    }
  }

  async fillPayment({ cardNumber = '4242 4242 4242 4242', expiry = '12/30', cvc = '123' } = {}) {
    await this.field('cardNumber').fill(cardNumber);
    await this.field('expiry').fill(expiry);
    await this.field('cvc').fill(cvc);
  }

  async placeOrder() {
    await this.placeOrderButton.click();
  }
}

class OrderPage extends BasePage {
  constructor(page) {
    super(page);
    this.confirmation = page.getByTestId('order-confirmation');
    this.orderNumber = page.getByTestId('order-number');
    this.status = page.getByTestId('order-status');
    this.tracker = page.getByTestId('order-tracker');
    this.currentStep = page.locator('[data-testid="order-tracker"] li[aria-current="step"]');
    this.cancelButton = page.getByTestId('cancel-order');
    this.items = page.getByTestId('order-item');
  }

  async open(id) {
    await this.goto(`/orders/${id}`);
    await this.status.waitFor();
  }

  async cancel() {
    this.page.once('dialog', (dialog) => dialog.accept());
    await this.cancelButton.click();
  }
}

module.exports = { CatalogPage, ProductPage, CartPage, CheckoutPage, OrderPage };
