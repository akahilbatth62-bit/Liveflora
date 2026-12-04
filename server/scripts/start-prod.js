// Production start-up script (used by Render via `npm start`).
//
// Render's FREE plan has no persistent disk: every deploy, restart or wake-up
// from sleep starts with a clean filesystem, so the SQLite file is gone.
// This script therefore:
//   1. creates the tables from schema.prisma (prisma db push),
//   2. seeds the demo data if the database is empty (or if forced), then
//   3. starts the web server on the PORT that Render provides.
const { execSync } = require('child_process');
const path = require('path');

const serverDir = path.join(__dirname, '..');
process.env.NODE_ENV = process.env.NODE_ENV || 'production';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'file:./prod.db';

async function main() {
  console.log('> Syncing database schema…');
  execSync('npx prisma db push --skip-generate', { cwd: serverDir, stdio: 'inherit', env: process.env });

  const env = require('../src/config/env'); // validates JWT_SECRET etc.
  const { prisma } = require('../src/db');
  const { seed } = require('../prisma/seed');

  const forceReseed = process.env.RESET_DEMO_DATA_ON_START === 'true';
  const userCount = await prisma.user.count();
  if (forceReseed || userCount === 0) {
    console.log(forceReseed ? '> Re-seeding demo data (forced)…' : '> Empty database: seeding demo data…');
    await seed(prisma);
    console.log('> Demo data ready. Admin login: admin@liveflora.com / Admin123!');
  } else {
    console.log(`> Database already has ${userCount} users - keeping existing data.`);
  }

  console.log(`> Starting LiveFlora on port ${env.port} (NODE_ENV=${env.nodeEnv})`);
  require('../src/server');
}

main().catch((err) => {
  console.error('Start-up failed:', err);
  process.exit(1);
});
