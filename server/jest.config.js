module.exports = {
  testEnvironment: 'node',
  // Runs ONCE before all test files: creates a fresh, empty test database.
  globalSetup: '<rootDir>/tests/setup/globalSetup.js',
  // Runs before EACH test file: points the app at the test DB.
  setupFiles: ['<rootDir>/tests/setup/env.js'],
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  testTimeout: 20000,
};
