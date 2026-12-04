const { prisma } = require('../db');
const { SHIPPING_CENTS, FREE_SHIPPING_OVER_CENTS } = require('../config/constants');

// Shipping is free above a threshold. Kept in one function so the cart page
// and checkout ALWAYS agree on the price (the server is the source of truth).
function calculateTotals(items) {
  const subtotalCents = items.reduce((sum, i) => sum + i.product.priceCents * i.quantity, 0);
  const shippingCents =
    subtotalCents === 0 || subtotalCents >= FREE_SHIPPING_OVER_CENTS ? 0 : SHIPPING_CENTS;
  return { subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
}

async function getCart(userId) {
  const items = await prisma.cartItem.findMany({
    where: { userId },
    include: { product: { include: { category: true } } },
    orderBy: { createdAt: 'asc' },
  });
  const itemCount = items.reduce((n, i) => n + i.quantity, 0);
  return { items, itemCount, ...calculateTotals(items) };
}

module.exports = { getCart, calculateTotals };
