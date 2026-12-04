const { prisma, containsInsensitive } = require('../db');
const AppError = require('../utils/AppError');

const SORTS = {
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  price_asc: [{ priceCents: 'asc' }, { id: 'asc' }],
  price_desc: [{ priceCents: 'desc' }, { id: 'asc' }],
  name_asc: [{ name: 'asc' }],
  name_desc: [{ name: 'desc' }],
};

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

async function listCategories(_req, res) {
  const categories = await prisma.category.findMany({
    orderBy: { id: 'asc' },
    include: { _count: { select: { products: true } } },
  });
  res.json({ categories });
}

// GET /api/products - search, filter, sort and paginate in the DATABASE
// (not in JavaScript), so it stays fast even with thousands of products.
async function listProducts(req, res) {
  const { search, category, minPrice, maxPrice, careLevel, inStock, sort, page, limit } =
    req.validated.query;

  const where = { AND: [] };
  if (search) {
    where.AND.push({
      OR: [{ name: containsInsensitive(search) }, { description: containsInsensitive(search) }],
    });
  }
  if (category) where.AND.push({ category: { slug: category } });
  if (careLevel) where.AND.push({ careLevel });
  if (inStock === 'true') where.AND.push({ stock: { gt: 0 } });
  if (minPrice !== undefined) where.AND.push({ priceCents: { gte: Math.round(minPrice * 100) } });
  if (maxPrice !== undefined) where.AND.push({ priceCents: { lte: Math.round(maxPrice * 100) } });

  // Run the page query and the total count in parallel.
  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: { category: true },
      orderBy: SORTS[sort],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.product.count({ where }),
  ]);

  res.json({ products, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
}

// Accepts a numeric id or a slug: /api/products/12 or /api/products/snake-plant
async function getProduct(req, res) {
  const { idOrSlug } = req.params;
  const where = /^\d+$/.test(idOrSlug) ? { id: Number(idOrSlug) } : { slug: idOrSlug };
  const product = await prisma.product.findUnique({ where, include: { category: true } });
  if (!product) throw AppError.notFound('Product not found');
  res.json({ product });
}

async function ensureCategory(categoryId) {
  if (categoryId === undefined) return;
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) throw AppError.badRequest('Category does not exist');
}

async function uniqueSlug(name, excludeId) {
  const base = slugify(name) || 'product';
  let slug = base;
  for (let n = 2; ; n += 1) {
    const clash = await prisma.product.findUnique({ where: { slug } });
    if (!clash || clash.id === excludeId) return slug;
    slug = `${base}-${n}`;
  }
}

async function createProduct(req, res) {
  const data = req.validated.body;
  await ensureCategory(data.categoryId);
  const product = await prisma.product.create({
    data: { ...data, slug: await uniqueSlug(data.name) },
    include: { category: true },
  });
  res.status(201).json({ product });
}

async function updateProduct(req, res) {
  const { id } = req.validated.params;
  const data = req.validated.body;
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw AppError.notFound('Product not found');
  await ensureCategory(data.categoryId);
  if (data.name && data.name !== existing.name) data.slug = await uniqueSlug(data.name, id);

  const product = await prisma.product.update({ where: { id }, data, include: { category: true } });
  res.json({ product });
}

async function deleteProduct(req, res) {
  const { id } = req.validated.params;
  // P2025 (record not found) is turned into a 404 by the error handler.
  await prisma.product.delete({ where: { id } });
  res.status(204).end();
}

module.exports = {
  listCategories,
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  slugify,
};
