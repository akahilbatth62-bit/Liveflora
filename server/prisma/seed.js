// Seed script: wipes the database and fills it with demo data.
// Run with:  npm run seed   (from the repo root)
// The `seed` function is exported so tests can reuse it for a known state.
const bcrypt = require('bcryptjs');
const data = require('./seedData');
const { SHIPPING_CENTS, FREE_SHIPPING_OVER_CENTS } = require('../src/config/constants');

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

async function clearDatabase(prisma) {
  // Delete children before parents to respect foreign keys.
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
}

async function seed(prisma, { withOrders = true } = {}) {
  await clearDatabase(prisma);

  const categoryBySlug = {};
  for (const c of data.categories) {
    categoryBySlug[c.slug] = await prisma.category.create({ data: c });
  }

  const productByName = {};
  const now = Date.now();
  for (const [i, p] of data.products.entries()) {
    const [name, cat, priceCents, stock, careLevel, sunlight, watering, description] = p;
    productByName[name] = await prisma.product.create({
      data: {
        name,
        slug: slugify(name),
        description,
        priceCents,
        stock,
        careLevel,
        sunlight,
        watering,
        categoryId: categoryBySlug[cat].id,
        // Stagger creation times so "newest" sorting is deterministic.
        createdAt: new Date(now - (data.products.length - i) * 60_000),
      },
    });
  }

  const userByEmail = {};
  for (const { password, ...u } of data.users) {
    userByEmail[u.email] = await prisma.user.create({
      data: { ...u, passwordHash: await bcrypt.hash(password, 10) },
    });
  }

  if (withOrders) {
    for (const [email, status, lines, daysAgo] of data.orders) {
      const user = userByEmail[email];
      const items = lines.map(([name, quantity]) => ({
        productId: productByName[name].id,
        productName: name,
        unitPriceCents: productByName[name].priceCents,
        quantity,
      }));
      const subtotalCents = items.reduce((s, i) => s + i.unitPriceCents * i.quantity, 0);
      const shippingCents = subtotalCents >= FREE_SHIPPING_OVER_CENTS ? 0 : SHIPPING_CENTS;
      await prisma.order.create({
        data: {
          userId: user.id,
          status,
          subtotalCents,
          shippingCents,
          totalCents: subtotalCents + shippingCents,
          shippingName: user.name,
          shippingLine1: user.addressLine1 || '45 Willow Lane',
          shippingCity: user.city || 'Austin',
          shippingState: user.state || 'TX',
          shippingPostal: user.postalCode || '73301',
          shippingCountry: user.country || 'United States',
          paymentLast4: '4242',
          createdAt: new Date(now - daysAgo * 86_400_000),
          items: { create: items },
        },
      });
    }
  }

  return { categoryBySlug, productByName, userByEmail };
}

module.exports = { seed, clearDatabase };

// Only run automatically when executed directly (node prisma/seed.js).
if (require.main === module) {
  require('../src/config/env'); // loads .env
  const { prisma } = require('../src/db');
  seed(prisma)
    .then(() => {
      console.log(
        `Seeded ${data.categories.length} categories, ${data.products.length} products, ` +
          `${data.users.length} users, ${data.orders.length} orders.`,
      );
      console.log('Admin login: admin@liveflora.com / Admin123!');
    })
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
