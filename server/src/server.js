const env = require('./config/env');
const app = require('./app');
const { prisma } = require('./db');

const server = app.listen(env.port, () => {
  console.log(`LiveFlora API listening on http://localhost:${env.port}/api`);
});

// Close DB connections cleanly on Ctrl+C / container stop.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  });
}
