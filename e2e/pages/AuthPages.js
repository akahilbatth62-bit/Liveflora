const { BasePage } = require('./BasePage');

class LoginPage extends BasePage {
  constructor(page) {
    super(page);
    this.email = page.getByTestId('login-email');
    this.password = page.getByTestId('login-password');
    this.submit = page.getByTestId('login-submit');
    this.error = page.getByTestId('login-error');
  }

  async open() {
    await this.goto('/login');
  }

  async login(email, password) {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }
}

class RegisterPage extends BasePage {
  constructor(page) {
    super(page);
    this.name = page.getByTestId('register-name');
    this.email = page.getByTestId('register-email');
    this.password = page.getByTestId('register-password');
    this.submit = page.getByTestId('register-submit');
    this.error = page.getByTestId('register-error');
  }

  async open() {
    await this.goto('/register');
  }

  async register({ name, email, password }) {
    await this.name.fill(name);
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }
}

module.exports = { LoginPage, RegisterPage };
