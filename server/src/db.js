const env = require('./config/env');
const { PrismaClient } = require('@prisma/client');

// One shared PrismaClient for the whole app. Creating a new client per request
// would open a new pool of DB connections each time and quickly exhaust them.
const prisma = new PrismaClient();

// SQLite's LIKE is already case-insensitive, but PostgreSQL needs
// `mode: 'insensitive'` (which SQLite rejects). This helper hides the difference.
const isSqlite = env.databaseUrl.startsWith('file:');
function containsInsensitive(value) {
  return isSqlite ? { contains: value } : { contains: value, mode: 'insensitive' };
}

module.exports = { prisma, containsInsensitive };
