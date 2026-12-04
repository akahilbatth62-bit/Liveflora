const bcrypt = require('bcryptjs');
const { prisma } = require('../db');
const AppError = require('../utils/AppError');
const { publicUser } = require('../utils/serializers');
const { ORDER_STATUS, LOW_STOCK_THRESHOLD } = require('../config/constants');
const { changeOrderStatus } = require('../services/orderService');
const { BCRYPT_ROUNDS } = require('./authController');

const userSummary = { select: { id: true, name: true, email: true } };

async function dashboard(_req, res) {
  const notCancelled = { status: { not: ORDER_STATUS.CANCELLED } };
  const [sales, orderCount, byStatus, lowStock, recentOrders, productCount, customerCount] =
    await Promise.all([
      // Aggregations run as SQL (SUM/COUNT), not by loading every order into memory.
      prisma.order.aggregate({ _sum: { totalCents: true }, where: notCancelled }),
      prisma.order.count(),
      prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.product.findMany({
        where: { stock: { lte: LOW_STOCK_THRESHOLD } },
        orderBy: [{ stock: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, stock: true, slug: true },
      }),
      prisma.order.findMany({ take: 5, orderBy: { createdAt: 'desc' }, include: { user: userSummary } }),
      prisma.product.count(),
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
    ]);

  const ordersByStatus = Object.fromEntries(Object.values(ORDER_STATUS).map((s) => [s, 0]));
  for (const row of byStatus) ordersByStatus[row.status] = row._count._all;

  res.json({
    totalSalesCents: sales._sum.totalCents ?? 0,
    orderCount,
    ordersByStatus,
    lowStockThreshold: LOW_STOCK_THRESHOLD,
    lowStock,
    recentOrders,
    productCount,
    customerCount,
  });
}

async function listOrders(req, res) {
  const { status } = req.validated.query;
  const orders = await prisma.order.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: 'desc' },
    include: { user: userSummary, items: true },
  });
  res.json({ orders });
}

async function updateOrderStatus(req, res) {
  const order = await changeOrderStatus(req.validated.params.id, req.validated.body.status);
  res.json({ order });
}

async function listUsers(_req, res) {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'asc' },
    include: { _count: { select: { orders: true } } },
  });
  res.json({ users: users.map(publicUser) });
}

async function createUser(req, res) {
  const { name, email, password, role } = req.validated.body;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw AppError.conflict('An account with this email already exists');
  const user = await prisma.user.create({
    data: { name, email, role, passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS) },
  });
  res.status(201).json({ user: publicUser(user) });
}

async function changeRole(req, res) {
  const { id } = req.validated.params;
  // Guard rail: an admin demoting themselves could lock everyone out.
  if (id === req.user.id) throw AppError.badRequest('You cannot change your own role');
  const user = await prisma.user.update({ where: { id }, data: { role: req.validated.body.role } });
  res.json({ user: publicUser(user) });
}

async function deleteUser(req, res) {
  const { id } = req.validated.params;
  if (id === req.user.id) throw AppError.badRequest('You cannot delete your own account');

  const user = await prisma.user.findUnique({
    where: { id },
    include: { _count: { select: { orders: true } } },
  });
  if (!user) throw AppError.notFound('User not found');
  // Orders are financial records - we refuse to silently delete them.
  if (user._count.orders > 0) {
    throw AppError.conflict('User has orders and cannot be deleted');
  }
  await prisma.user.delete({ where: { id } }); // cart items cascade-delete
  res.status(204).end();
}

module.exports = {
  dashboard,
  listOrders,
  updateOrderStatus,
  listUsers,
  createUser,
  changeRole,
  deleteUser,
};
