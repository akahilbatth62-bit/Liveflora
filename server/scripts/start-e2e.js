// Starts the API for Playwright end-to-end tests against a separate,
// freshly-seeded SQLite file (e2e.db), so E2E runs never touch dev data and
// always begin from the same known state.
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const serverDir = path.join(__dirname, '..');
process.env.DATABASE_URL = 'file:./e2e.db';
process.env.NODE_ENV = 'e2e';
process.env.PORT = process.env.PORT || '4100';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'e2e-secret';

for (const file of ['e2e.db', 'e2e.db-journal']) {
  fs.rmSync(path.join(serverDir, 'prisma', file), { force: true });
}
execSync('npx prisma db push --skip-generate', { cwd: serverDir, stdio: 'inherit', env: process.env });
execSync('node prisma/seed.js', { cwd: serverDir, stdio: 'inherit', env: process.env });

require('../src/server');
