const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const serverDir = path.join(__dirname, '..', '..');

// Start every test run from a brand-new, throwaway SQLite file, then let Prisma
// create the tables so they always match schema.prisma.
module.exports = async () => {
  for (const file of ['test.db', 'test.db-journal']) {
    fs.rmSync(path.join(serverDir, 'prisma', file), { force: true });
  }
  execSync('npx prisma db push --skip-generate', {
    cwd: serverDir,
    env: { ...process.env, DATABASE_URL: 'file:./test.db' },
    stdio: 'ignore',
  });
};
