// All API routes in one readable table. Each line reads left to right:
// METHOD path -> middleware (auth, validation) -> controller.
const { Router } = require('express');
const validate = require('../middleware/validate');
const { authenticate, requireAdmin } = require('../middleware/auth');
const s = require('../validators/schemas');
const auth = require('../controllers/authController');
const products = require('../controllers/productController');
const cart = require('../controllers/cartController');
const orders = require('../controllers/orderController');
const admin = require('../controllers/adminController');

const router = Router();

router.get('/health', (_req, res) => res.json({ status: 'ok' }));

// ---- Auth & profile ----
router.post('/auth/register', validate({ body: s.register }), auth.register);
router.post('/auth/login', validate({ body: s.login }), auth.login);
router.get('/auth/me', authenticate, auth.me);
router.put('/profile', authenticate, validate({ body: s.updateProfile }), auth.updateProfile);

// ---- Catalog (public) ----
router.get('/categories', products.listCategories);
router.get('/products', validate({ query: s.productQuery }), products.listProducts);
router.get('/products/:idOrSlug', products.getProduct);

// ---- Product management (admin) ----
router.post('/products', authenticate, requireAdmin, validate({ body: s.productBody }), products.createProduct);
router.patch(
  '/products/:id',
  authenticate,
  requireAdmin,
  validate({ params: s.idParam, body: s.productPatch }),
  products.updateProduct,
);
router.delete('/products/:id', authenticate, requireAdmin, validate({ params: s.idParam }), products.deleteProduct);

// ---- Cart (logged-in users) ----
router.get('/cart', authenticate, cart.show);
router.post('/cart/items', authenticate, validate({ body: s.addToCart }), cart.addItem);
router.patch(
  '/cart/items/:productId',
  authenticate,
  validate({ params: s.productIdParam, body: s.updateCartItem }),
  cart.updateItem,
);
router.delete('/cart/items/:productId', authenticate, validate({ params: s.productIdParam }), cart.removeItem);
router.delete('/cart', authenticate, cart.clear);

// ---- Orders (logged-in users) ----
router.post('/orders', authenticate, validate({ body: s.checkout }), orders.create);
router.get('/orders', authenticate, orders.listMine);
router.get('/orders/:id', authenticate, validate({ params: s.idParam }), orders.getOne);
router.post('/orders/:id/cancel', authenticate, validate({ params: s.idParam }), orders.cancelMine);

// ---- Admin ----
// router.use applies both middlewares to EVERY /admin route below, so we
// can't accidentally forget the role check on a new admin endpoint.
const adminRouter = Router();
adminRouter.use(authenticate, requireAdmin);
adminRouter.get('/dashboard', admin.dashboard);
adminRouter.get('/orders', validate({ query: s.adminOrderQuery }), admin.listOrders);
adminRouter.patch('/orders/:id/status', validate({ params: s.idParam, body: s.orderStatus }), admin.updateOrderStatus);
adminRouter.get('/users', admin.listUsers);
adminRouter.post('/users', validate({ body: s.adminCreateUser }), admin.createUser);
adminRouter.patch('/users/:id/role', validate({ params: s.idParam, body: s.changeRole }), admin.changeRole);
adminRouter.delete('/users/:id', validate({ params: s.idParam }), admin.deleteUser);
router.use('/admin', adminRouter);

module.exports = router;
