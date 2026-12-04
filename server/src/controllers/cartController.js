const { prisma } = require('../db');
const AppError = require('../utils/AppError');
const { getCart } = require('../services/cartService');

async function show(req, res) {
  res.json(await getCart(req.user.id));
}

async function findProductOr404(productId) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw AppError.notFound('Product not found');
  return product;
}

function assertStock(product, quantity) {
  if (product.stock === 0) throw AppError.conflict(`"${product.name}" is out of stock`);
  if (quantity > product.stock) {
    throw AppError.conflict(`Only ${product.stock} of "${product.name}" available`, {
      available: product.stock,
    });
  }
}

// POST /api/cart/items - adding a product that is already in the cart
// increases its quantity instead of creating a duplicate row.
async function addItem(req, res) {
  const { productId, quantity } = req.validated.body;
  const product = await findProductOr404(productId);

  const existing = await prisma.cartItem.findUnique({
    where: { userId_productId: { userId: req.user.id, productId } },
  });
  const newQuantity = (existing?.quantity ?? 0) + quantity;
  // Checked here for good UX; checkout checks AGAIN because stock may change
  // between "add to cart" and "pay".
  assertStock(product, newQuantity);

  await prisma.cartItem.upsert({
    where: { userId_productId: { userId: req.user.id, productId } },
    create: { userId: req.user.id, productId, quantity },
    update: { quantity: newQuantity },
  });
  res.status(201).json(await getCart(req.user.id));
}

async function updateItem(req, res) {
  const { productId } = req.validated.params;
  const { quantity } = req.validated.body;
  const product = await findProductOr404(productId);
  const existing = await prisma.cartItem.findUnique({
    where: { userId_productId: { userId: req.user.id, productId } },
  });
  if (!existing) throw AppError.notFound('Item is not in your cart');

  // Only check stock when INCREASING. If stock dropped below what is already
  // in the cart, the customer must still be able to step the quantity down.
  if (quantity > existing.quantity) assertStock(product, quantity);

  await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity } });
  res.json(await getCart(req.user.id));
}

async function removeItem(req, res) {
  const { productId } = req.validated.params;
  const { count } = await prisma.cartItem.deleteMany({ where: { userId: req.user.id, productId } });
  if (count === 0) throw AppError.notFound('Item is not in your cart');
  res.json(await getCart(req.user.id));
}

async function clear(req, res) {
  await prisma.cartItem.deleteMany({ where: { userId: req.user.id } });
  res.json(await getCart(req.user.id));
}

module.exports = { show, addItem, updateItem, removeItem, clear };
