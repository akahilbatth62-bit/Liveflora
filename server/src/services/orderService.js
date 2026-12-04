const { prisma } = require('../db');
const AppError = require('../utils/AppError');
const { ORDER_STATUS, ORDER_TRANSITIONS } = require('../config/constants');
const { calculateTotals } = require('./cartService');

// ---------------------------------------------------------------------------
// Simulated payment. There is no real payment provider: we validate the card
// the way a real gateway would (Luhn checksum, expiry) and use a well-known
// "decline" test number so the failure path can be tested too.
// ---------------------------------------------------------------------------
const DECLINED_TEST_CARD = '4000000000000002';

function passesLuhn(number) {
  let sum = 0;
  let double = false;
  for (let i = number.length - 1; i >= 0; i -= 1) {
    let digit = Number(number[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function simulatePayment({ cardNumber, expiry }, now = new Date()) {
  if (!passesLuhn(cardNumber)) throw AppError.badRequest('Invalid card number');

  const [mm, yy] = expiry.split('/').map(Number);
  // A card is valid until the END of its expiry month.
  const expiresAt = new Date(2000 + yy, mm, 1);
  if (expiresAt <= now) throw AppError.badRequest('Card has expired');

  if (cardNumber === DECLINED_TEST_CARD) {
    // 402 Payment Required is the semantically correct code for a declined payment.
    throw new AppError(402, 'Payment declined by the card issuer');
  }
  return { last4: cardNumber.slice(-4) };
}

// ---------------------------------------------------------------------------
// Checkout: turns the user's cart into an order.
// Everything inside $transaction is ALL-OR-NOTHING: if any step throws, every
// change made so far (including stock decrements) is rolled back.
// ---------------------------------------------------------------------------
async function checkout(userId, { shipping, payment, saveAddress }) {
  const { last4 } = simulatePayment(payment);

  return prisma.$transaction(async (tx) => {
    const cartItems = await tx.cartItem.findMany({
      where: { userId },
      include: { product: true },
    });
    if (cartItems.length === 0) throw AppError.badRequest('Your cart is empty');

    for (const item of cartItems) {
      // Atomic "decrement only if enough stock" in ONE SQL statement:
      //   UPDATE Product SET stock = stock - qty WHERE id = ? AND stock >= qty
      // If two customers buy the last plant at the same moment, only one UPDATE
      // can match; the other gets count === 0 and its whole transaction rolls
      // back. Reading stock first and writing later would allow overselling.
      const result = await tx.product.updateMany({
        where: { id: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (result.count === 0) {
        const fresh = await tx.product.findUnique({ where: { id: item.productId } });
        throw AppError.conflict(
          `Not enough stock for "${item.product.name}" (only ${fresh?.stock ?? 0} left)`,
          { productId: item.productId, available: fresh?.stock ?? 0 },
        );
      }
    }

    const totals = calculateTotals(cartItems);
    const order = await tx.order.create({
      data: {
        userId,
        status: ORDER_STATUS.PLACED,
        ...totals,
        shippingName: shipping.name,
        shippingLine1: shipping.addressLine1,
        shippingLine2: shipping.addressLine2 || null,
        shippingCity: shipping.city,
        shippingState: shipping.state,
        shippingPostal: shipping.postalCode,
        shippingCountry: shipping.country,
        paymentLast4: last4,
        items: {
          create: cartItems.map((item) => ({
            productId: item.productId,
            productName: item.product.name,
            unitPriceCents: item.product.priceCents,
            quantity: item.quantity,
          })),
        },
      },
      include: { items: true },
    });

    await tx.cartItem.deleteMany({ where: { userId } });

    if (saveAddress) {
      await tx.user.update({
        where: { id: userId },
        data: {
          addressLine1: shipping.addressLine1,
          addressLine2: shipping.addressLine2 || null,
          city: shipping.city,
          state: shipping.state,
          postalCode: shipping.postalCode,
          country: shipping.country,
        },
      });
    }

    return order;
  });
}

// ---------------------------------------------------------------------------
// Change an order's status (admin) or cancel it (admin or owner).
// Cancelling puts the items back in stock - in the same transaction, so the
// status and the inventory can never disagree.
// ---------------------------------------------------------------------------
async function changeOrderStatus(orderId, newStatus) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) throw AppError.notFound('Order not found');

    if (order.status === newStatus) return order; // idempotent: nothing to do

    const allowed = ORDER_TRANSITIONS[order.status] || [];
    if (!allowed.includes(newStatus)) {
      throw AppError.conflict(`Cannot change order from ${order.status} to ${newStatus}`);
    }

    // Conditional update guards against two admins changing the same order at
    // once: it only succeeds if the status is still what we just read.
    const updated = await tx.order.updateMany({
      where: { id: orderId, status: order.status },
      data: { status: newStatus },
    });
    if (updated.count === 0) throw AppError.conflict('Order was modified by someone else, please retry');

    if (newStatus === ORDER_STATUS.CANCELLED) {
      for (const item of order.items) {
        if (item.productId == null) continue; // product was deleted; nothing to restock
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }

    return tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
  });
}

module.exports = { checkout, changeOrderStatus, simulatePayment, passesLuhn, DECLINED_TEST_CARD };
