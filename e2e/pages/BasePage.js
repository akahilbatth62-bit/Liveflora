// Page Object Model (POM): each page of the app gets a class that knows HOW to
// interact with it (selectors, clicks). Tests then read like user stories
// ("loginPage.login(...)") and if the UI changes, we fix ONE class instead of
// every test. We select by data-testid so styling changes don't break tests.
class BasePage {
  constructor(page) {
    this.page = page;
    this.cartCount = page.getByTestId('cart-count');
    this.navLogout = page.getByTestId('nav-logout');
    this.navLogin = page.getByTestId('nav-login');
    this.navProfile = page.getByTestId('nav-profile');
    this.navAdmin = page.getByTestId('nav-admin');
  }

  async goto(path = '/') {
    await this.page.goto(path);
  }

  async logout() {
    await this.navLogout.click();
  }
}

module.exports = { BasePage };
