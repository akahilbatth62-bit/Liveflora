const { prisma } = require('../db');
const AppError = require('../utils/AppError');
const { ROLES, ORDER_STATUS } = require('../config/constants');
const orderService = require('../services/orderService');

const orderInclude = {
  items: { include: { product: { select: { id: true, slug: true, imageUrl: true, categoryId: true } } } },
};

async function create(req, res) {
  const order = await orderService.checkout(req.user.id, req.validated.body);
  res.status(201).json({ order });
}

async function listMine(req, res) {
  const orders = await prisma.order.findMany({
    where: { userId: req.user.id },
    include: orderInclude,
    orderBy: { createdAt: 'desc' },
  });
  res.json({ orders });
}

// Customers may only see their own orders; admins may see any.
async function loadAuthorizedOrder(req) {
  const order = await prisma.order.findUnique({
    where: { id: req.validated.params.id },
    include: { ...orderInclude, user: { select: { id: true, name: true, email: true } } },
  });
  // Return 404 (not 403) for other people's orders so we don't even reveal
  // that the order id exists.
  if (!order || (order.userId !== req.user.id && req.user.role !== ROLES.ADMIN)) {
    throw AppError.notFound('Order not found');
  }
  return order;
}

async function getOne(req, res) {
  res.json({ order: await loadAuthorizedOrder(req) });
}

// Customers can cancel their own order only while it is still PLACED
// (once the nursery starts processing it, they must contact support).
async function cancelMine(req, res) {
  const order = await loadAuthorizedOrder(req);
  if (req.user.role !== ROLES.ADMIN && order.status !== ORDER_STATUS.PLACED) {
    throw AppError.conflict('Only orders that have not started processing can be cancelled');
  }
  await orderService.changeOrderStatus(order.id, ORDER_STATUS.CANCELLED);
  res.json({ order: await loadAuthorizedOrder(req) });
}

module.exports = { create, listMine, getOne, cancelMine };
