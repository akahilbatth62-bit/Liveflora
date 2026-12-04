const bcrypt = require('bcryptjs');
const { prisma } = require('../db');
const AppError = require('../utils/AppError');
const { signToken } = require('../middleware/auth');
const { publicUser } = require('../utils/serializers');
const { ROLES } = require('../config/constants');

// bcrypt "cost factor": each +1 doubles the hashing time, making brute force
// slower. 10 is a common balance between security and speed.
const BCRYPT_ROUNDS = 10;

async function register(req, res) {
  const { name, email, password } = req.validated.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw AppError.conflict('An account with this email already exists');

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  // Role is hard-coded: self-registration can NEVER create an admin.
  const user = await prisma.user.create({
    data: { name, email, passwordHash, role: ROLES.CUSTOMER },
  });

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}

async function login(req, res) {
  const { email, password } = req.validated.body;
  const user = await prisma.user.findUnique({ where: { email } });

  // Same message whether the email or the password is wrong, so attackers
  // cannot use the login form to discover which emails are registered.
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw AppError.unauthorized('Invalid email or password');

  res.json({ token: signToken(user), user: publicUser(user) });
}

async function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

async function updateProfile(req, res) {
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: req.validated.body, // validated + stripped: cannot contain role/email/passwordHash
  });
  res.json({ user: publicUser(user) });
}

module.exports = { register, login, me, updateProfile, BCRYPT_ROUNDS };
