// Centralised configuration. Every other file imports settings from here
// instead of reading process.env directly, so missing values fail fast in ONE place.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL || 'file:./dev.db',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim()),
};

// Prisma reads DATABASE_URL from process.env, so make sure it is always set.
process.env.DATABASE_URL = env.databaseUrl;

if (!env.jwtSecret) {
  if (env.nodeEnv === 'production') {
    // Refuse to start in production with no secret: tokens would be forgeable.
    throw new Error('JWT_SECRET must be set in production');
  }
  env.jwtSecret = 'dev-only-insecure-secret';
}

module.exports = env;
