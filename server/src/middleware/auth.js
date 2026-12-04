const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { prisma } = require('../db');
const AppError = require('../utils/AppError');
const { ROLES } = require('../config/constants');

function signToken(user) {
  // The payload is readable by anyone (JWTs are signed, not encrypted), so we
  // only put the user id and role in it - never secrets.
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

// Middleware: require a valid "Authorization: Bearer <token>" header.
async function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw AppError.unauthorized();
  }

  let payload;
  try {
    // verify() checks the signature AND the expiry. A tampered token fails here.
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw AppError.unauthorized('Invalid or expired token');
  }

  // Load the user fresh from the DB so a deleted user or a changed role takes
  // effect immediately, instead of trusting a possibly stale token payload.
  const user = await prisma.user.findUnique({ where: { id: Number(payload.sub) } });
  if (!user) throw AppError.unauthorized('User no longer exists');

  req.user = user;
  next();
}

// Middleware: must run AFTER authenticate. 401 = "who are you?", 403 = "I know
// who you are, but you are not allowed".
function requireAdmin(req, _res, next) {
  if (req.user?.role !== ROLES.ADMIN) {
    throw AppError.forbidden('Admin access required');
  }
  next();
}

module.exports = { signToken, authenticate, requireAdmin };
