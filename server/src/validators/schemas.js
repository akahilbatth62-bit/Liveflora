// All request validation schemas, written with zod.
// zod both VALIDATES (rejects bad input) and PARSES (e.g. turns "12" into 12).
const { z } = require('zod');
const { ROLES, ORDER_STATUS, CARE_LEVELS } = require('../config/constants');

const trimmed = (max = 200) => z.string().trim().min(1, 'Required').max(max);
const optionalText = (max = 200) => z.string().trim().max(max).optional().nullable();

const idParam = z.object({ id: z.coerce.number().int().positive() });
const productIdParam = z.object({ productId: z.coerce.number().int().positive() });

// ---------- Auth & profile ----------
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(100)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

const email = z.string().trim().toLowerCase().pipe(z.email('Invalid email address'));

const register = z.object({ name: trimmed(80), email, password });
const login = z.object({ email, password: z.string().min(1, 'Required') });

const address = {
  phone: optionalText(30),
  addressLine1: optionalText(),
  addressLine2: optionalText(),
  city: optionalText(100),
  state: optionalText(100),
  postalCode: optionalText(20),
  country: optionalText(100),
};
const updateProfile = z.object({ name: trimmed(80).optional(), ...address });

// ---------- Products ----------
const careLevel = z.enum(CARE_LEVELS);

const productQuery = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(), // category slug
  minPrice: z.coerce.number().min(0).optional(), // dollars, from the UI
  maxPrice: z.coerce.number().min(0).optional(),
  careLevel: careLevel.optional(),
  inStock: z.enum(['true', 'false']).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'name_asc', 'name_desc']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

const productBody = z.object({
  name: trimmed(120),
  description: trimmed(2000),
  priceCents: z.number().int().positive().max(10_000_00),
  stock: z.number().int().min(0).max(100_000),
  categoryId: z.number().int().positive(),
  imageUrl: z.url().max(500).optional().nullable(),
  careLevel: careLevel.optional().nullable(),
  sunlight: optionalText(120),
  watering: optionalText(120),
});
// PATCH = partial update, e.g. { stock: 20 } or { priceCents: 1299 }.
const productPatch = productBody
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, 'Provide at least one field to update');

// ---------- Cart ----------
const addToCart = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(99).default(1),
});
const updateCartItem = z.object({ quantity: z.number().int().min(1).max(99) });

// ---------- Checkout ----------
const shipping = z.object({
  name: trimmed(80),
  addressLine1: trimmed(),
  addressLine2: optionalText(),
  city: trimmed(100),
  state: trimmed(100),
  postalCode: trimmed(20),
  country: trimmed(100),
});

// Simulated card details. We validate the format but never store the full number.
const payment = z.object({
  cardNumber: z
    .string()
    .transform((s) => s.replace(/[\s-]/g, ''))
    .pipe(z.string().regex(/^\d{13,19}$/, 'Card number must be 13-19 digits')),
  expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Expiry must be MM/YY'),
  cvc: z.string().regex(/^\d{3,4}$/, 'CVC must be 3 or 4 digits'),
});

const checkout = z.object({ shipping, payment, saveAddress: z.boolean().optional() });

// ---------- Admin ----------
const orderStatus = z.object({ status: z.enum(Object.values(ORDER_STATUS)) });
const adminOrderQuery = z.object({ status: z.enum(Object.values(ORDER_STATUS)).optional() });
const role = z.enum(Object.values(ROLES));
const adminCreateUser = z.object({ name: trimmed(80), email, password, role: role.default('CUSTOMER') });
const changeRole = z.object({ role });

module.exports = {
  idParam,
  productIdParam,
  register,
  login,
  updateProfile,
  productQuery,
  productBody,
  productPatch,
  addToCart,
  updateCartItem,
  checkout,
  orderStatus,
  adminOrderQuery,
  adminCreateUser,
  changeRole,
};
