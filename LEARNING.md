# 📚 Learning Guide — How LiveFlora Works

This guide explains the whole project for someone re-learning web development. Read it top to bottom once, then
use it as a map when you open the code. File paths are given so you can jump straight to the real thing.

**Contents**

1. [The big picture](#1-the-big-picture)
2. [How the frontend talks to the backend](#2-how-the-frontend-talks-to-the-backend)
3. [Inside the Express server](#3-inside-the-express-server)
4. [Authentication with JWT and admin roles](#4-authentication-with-jwt-and-admin-roles)
5. [The database: SQL, Prisma and the schema](#5-the-database-sql-prisma-and-the-schema)
6. [How checkout updates inventory safely](#6-how-checkout-updates-inventory-safely)
7. [The React frontend](#7-the-react-frontend)
8. [How the API tests work](#8-how-the-api-tests-work-jest--supertest)
9. [How the Playwright E2E tests work](#9-how-the-playwright-e2e-tests-work)
10. [CI with GitHub Actions](#10-ci-with-github-actions)
11. [Exercises to practise](#11-exercises-to-practise)
12. [12 interview questions with answers](#12-interview-questions-with-answers)
13. [Glossary](#13-glossary)

---

## 1. The big picture

LiveFlora is three programs that cooperate:

| Program | Runs where | Job |
| --- | --- | --- |
| **React client** (`client/`) | In the user's browser | Draws the pages, reacts to clicks, calls the API |
| **Express API** (`server/`) | On a server (your PC in dev, port 4000) | Business rules, security, talks to the database |
| **Database** (SQLite file `server/prisma/dev.db`) | Next to the server | Stores users, products, carts, orders permanently |

The golden rule: **the browser is not trusted**. Anyone can open DevTools and change JavaScript or send any request
they like. So every important decision — "is this user an admin?", "is there enough stock?", "what is the total
price?" — is made on the **server**. The client only makes things pleasant to use.

```
Browser (React)  --HTTP JSON-->  Express API  --SQL via Prisma-->  Database
     ^                               |
     +-------- JSON response --------+
```

## 2. How the frontend talks to the backend

### HTTP in one paragraph
The client sends an **HTTP request**: a *method* (GET = read, POST = create, PUT/PATCH = update, DELETE = remove),
a *URL* (`/api/products/12`), *headers* (metadata such as `Authorization`) and optionally a *body* (JSON data). The
server replies with a **status code** (200 OK, 201 Created, 404 Not Found…) and usually a JSON body.

### One function for every request
Open `client/src/api/client.js`. Every API call in the app goes through `apiFetch`:

```js
const token = tokenStore.get();
if (token) headers.Authorization = `Bearer ${token}`;   // prove who we are
response = await fetch(`/api${path}`, { method, headers, body: JSON.stringify(body) });
if (!response.ok) throw new ApiError(response.status, data.error?.message);
```

Why one function? Adding the token, parsing JSON and handling errors happen in **one place**. Pages simply write
`await api.get('/products')` and use `try/catch` to show errors.

### Why `/api` works without writing `http://localhost:4000`
In development two servers run: Vite on **5173** (serves React) and Express on **4000**. `client/vite.config.js`
sets up a **proxy**: when the browser asks Vite for `/api/...`, Vite forwards it to Express. The browser thinks it is
talking to a single origin, so we avoid CORS problems and the code uses short relative URLs.

### A full round trip: "Add to cart"
1. You click **Add to cart** in `ProductDetail.jsx` → `addItem(product.id, quantity)` from `CartContext`.
2. `CartContext` calls `api.post('/cart/items', { productId, quantity })`.
3. Vite proxies the request to Express → route `POST /cart/items` in `server/src/routes/index.js`.
4. `authenticate` checks the token; `validate` checks the body; `cartController.addItem` checks stock and saves.
5. The server responds `201` with the **whole recalculated cart**; React stores it and the cart badge updates.

## 3. Inside the Express server

Express is a minimal web framework: you register **middleware** functions that run in order for each request.

`server/src/app.js` builds the app:

```js
app.use(helmet());              // security headers
app.use(cors({ origin: ... })); // which websites may call us
app.use(express.json());        // turn JSON bodies into req.body
app.use('/api', routes);        // our endpoints
app.use(notFound);              // nothing matched → 404
app.use(errorHandler);          // anything threw → one consistent JSON error
```

`app.js` **builds** the app; `server.js` **starts** it (`app.listen`). The split lets tests import the app without
opening a network port.

### Layers (separation of concerns)

| Layer | Folder | Responsibility | Example |
| --- | --- | --- | --- |
| Routes | `src/routes/index.js` | Map URL + method to a chain of functions | `router.post('/orders', authenticate, validate(...), orders.create)` |
| Middleware | `src/middleware/` | Cross-cutting checks | `authenticate`, `requireAdmin`, `validate`, `errorHandler` |
| Validators | `src/validators/schemas.js` | Describe valid input with zod | password ≥ 8 chars with a number |
| Controllers | `src/controllers/` | Read the request, call logic, send a response | `res.status(201).json({ order })` |
| Services | `src/services/` | Business logic that is bigger than one request | checkout transaction, order status rules |

### Centralised error handling
Instead of `try/catch` in every route, code just **throws**:

```js
if (!product) throw AppError.notFound('Product not found');
```

Express 5 automatically forwards thrown errors (even from `async` functions) to `errorHandler`
(`src/middleware/errorHandler.js`), which converts them into `{ error: { message } }` with the right status code. It
also translates database errors (e.g. Prisma's "unique constraint" `P2002` → `409 Conflict`) and hides stack traces
for unexpected `500` errors.

### Validation with zod
`validate({ body: s.register })` runs a zod schema before the controller. Bad input → `400` with a list of fields.
Parsed data is put in `req.validated.body`. Unknown fields are **stripped**, which blocks *mass assignment*: a user
sending `{ "role": "ADMIN" }` to `PUT /profile` simply has that field ignored.

## 4. Authentication with JWT and admin roles

### Passwords: hashing with bcrypt
We never store passwords. On sign-up (`authController.register`):

```js
const passwordHash = await bcrypt.hash(password, 10);
```

A **hash** is one-way: you cannot turn it back into the password. On login, `bcrypt.compare(password, hash)`
hashes the attempt the same way and compares. bcrypt adds a random **salt** (so two users with the same password get
different hashes) and is deliberately **slow** (cost factor 10) to make brute-force guessing expensive.

The login error is always "Invalid email or password" — never "email not found" — so attackers can't use the login
form to discover which emails have accounts.

### JWT: the "wristband"
After login the server gives the client a **JSON Web Token**. Think of a festival wristband: the entrance checks your
ticket once, then any gate can check the wristband without going back to the ticket office.

A JWT has three dot-separated parts: `header.payload.signature`.
- The **payload** holds `{ sub: userId, role, exp }`. It is only Base64-encoded — *anyone can read it*, so never put
  secrets in it.
- The **signature** is made with `JWT_SECRET`, which only the server knows. If anyone changes the payload (e.g. edits
  `role` to `ADMIN`), the signature no longer matches and `jwt.verify` rejects it. That's what the test
  *"returns 401 for a tampered token"* proves.

### The flow
```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Express API
    participant D as Database
    B->>A: POST /api/auth/login {email, password}
    A->>D: find user by email
    A->>A: bcrypt.compare(password, hash)
    A-->>B: 200 { token, user }
    B->>B: localStorage.setItem(token)
    B->>A: GET /api/orders  (Authorization: Bearer token)
    A->>A: jwt.verify(token, secret)
    A->>D: load user by id (fresh role!)
    A-->>B: 200 { orders: [...] }
```

### `authenticate` and `requireAdmin` (`src/middleware/auth.js`)
- `authenticate` reads `Authorization: Bearer <token>`, verifies it, then **loads the user from the database** and puts
  it on `req.user`. Loading fresh means a deleted user or a demoted admin loses access immediately, even though their
  old token is still "valid".
- `requireAdmin` runs after it and returns **403** unless `req.user.role === 'ADMIN'`.

**401 vs 403:** 401 = "I don't know who you are" (no/invalid token). 403 = "I know who you are, but you're not
allowed".

All admin routes are mounted on a sub-router that applies both checks once:

```js
adminRouter.use(authenticate, requireAdmin);
```

so a future admin endpoint can't accidentally forget the role check.

### Logout
JWTs are **stateless** — the server keeps no session list. Logging out = the client deletes the token
(`AuthContext.logout`). Trade-off: a stolen token works until it expires (7 days here). Real systems use short-lived
tokens plus refresh tokens, or a server-side deny-list.

### Frontend route guards
`client/src/components/RouteGuards.jsx` hides private pages (`ProtectedRoute`, `AdminRoute`). This is **UX only** —
the real protection is the server returning 401/403.

### Where the token lives
We keep it in `localStorage` (simple; survives refresh). Downside: if an attacker manages to run JavaScript on our page
(XSS), they can read it. The more secure option is an **httpOnly cookie**, which JavaScript cannot read but which
requires CSRF protection. That's listed under "Future improvements" — a good interview talking point.

## 5. The database: SQL, Prisma and the schema

### Relational databases in 60 seconds
Data lives in **tables** (rows and columns). Each row has a **primary key** (`id`). Tables are linked by **foreign
keys**: `Order.userId` points at `User.id`. SQL is the language for querying them:

```sql
SELECT * FROM Product WHERE stock > 0 ORDER BY priceCents ASC LIMIT 12;
```

### What Prisma does
Prisma is an **ORM** (Object-Relational Mapper). You describe tables in `server/prisma/schema.prisma`, and Prisma:
1. **creates the tables** (`prisma db push`), and
2. **generates a JavaScript client** so you write `prisma.product.findMany({ where: { stock: { gt: 0 } } })`
   instead of raw SQL. Prisma writes safe, parameterised SQL for you — no SQL injection.

### Reading the schema
```prisma
model CartItem {
  id        Int @id @default(autoincrement())   // primary key
  userId    Int
  productId Int
  quantity  Int
  user      User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  product   Product @relation(fields: [productId], references: [id], onDelete: Cascade)
  @@unique([userId, productId])                 // one row per user+product
}
```

- `@relation(... onDelete: Cascade)` — deleting a user also deletes their cart rows.
- `@@unique([userId, productId])` — the database itself guarantees no duplicate cart lines.

Key design decisions (all commented in the schema):

| Decision | Why |
| --- | --- |
| Prices in **integer cents** (`priceCents`) | Floating point can't represent money exactly (`0.1 + 0.2 = 0.30000000000000004`) |
| Status and role are **strings**, validated in code | SQLite has no enums; keeps the schema portable to PostgreSQL/MySQL |
| `OrderItem` copies `productName` and `unitPriceCents` | A **snapshot**: past orders must not change when a price changes |
| `OrderItem.productId` is nullable with `onDelete: SetNull` | Admins can delete a product without destroying sales history |
| Order copies the shipping address | Editing your profile later doesn't rewrite where an old order went |
| Users with orders cannot be deleted (409) | Orders are financial records |

### Switching database
Change `provider = "sqlite"` to `"postgresql"` and set `DATABASE_URL`. The only behavioural difference we rely on —
case-insensitive search — is wrapped in `containsInsensitive()` in `server/src/db.js`.

### Seeding
`server/prisma/seed.js` deletes everything (children first, because of foreign keys) and inserts categories, 32
products, 3 users and 5 orders. It exports a `seed()` function so the **tests reuse it** to get a known state.

## 6. How checkout updates inventory safely

This is the most important piece of business logic: `server/src/services/orderService.js → checkout()`.

### The problem
Two customers both have the last 2 "String of Pearls" in their carts and click **Place order** at the same moment.
A naive implementation:

```js
const p = await findProduct();         // both read stock = 2
if (p.stock >= 2) {                    // both pass the check
  await setStock(p.stock - 2);         // both write 0  → we sold 4 plants we didn't have!
}
```

This is a **race condition** ("check-then-act").

### The solution: an atomic conditional update inside a transaction
```js
return prisma.$transaction(async (tx) => {
  for (const item of cartItems) {
    const result = await tx.product.updateMany({
      where: { id: item.productId, stock: { gte: item.quantity } },   // only if enough stock
      data:  { stock: { decrement: item.quantity } },
    });
    if (result.count === 0) throw AppError.conflict('Not enough stock…');  // → ROLLBACK
  }
  const order = await tx.order.create({ ... });
  await tx.cartItem.deleteMany({ where: { userId } });
  return order;
});
```

1. The `updateMany` becomes **one SQL statement**:
   `UPDATE Product SET stock = stock - 2 WHERE id = ? AND stock >= 2`. The database executes it atomically, so only
   one of the two customers' updates can match. The other gets `count === 0`.
2. `$transaction` makes the whole checkout **all-or-nothing** (the "A" in **ACID** = Atomicity). If the third item
   in a cart is out of stock, the decrements already done for items 1 and 2 are **rolled back**, no order is
   created, and the cart is untouched.

Two API tests prove this: *"rolls back the WHOLE order if any item went out of stock"* and *"never oversells when
two customers race for the last items"* (it fires two checkouts with `Promise.all` and expects one 201 and one 409).

### Payment simulation
Before the transaction, `simulatePayment` validates the card like a real gateway: Luhn checksum, expiry date, and a
special test number `4000 0000 0000 0002` that returns **402 Payment Required**. Only the last 4 digits are stored.

### Cancelling restores stock
`changeOrderStatus()` uses a small **state machine** (`ORDER_TRANSITIONS` in `src/config/constants.js`):

```
PLACED → PROCESSING → SHIPPED → DELIVERED
   ↘          ↘
   CANCELLED  CANCELLED
```

Illegal moves (e.g. DELIVERED → PLACED) return 409. Cancelling increments stock for each item in the **same
transaction** as the status change, so status and inventory can never disagree.

### The server calculates money
The cart total, shipping (free over $75) and order total are calculated by `calculateTotals()` on the server. The
client only displays them; a tampered client can't change what you pay.

## 7. The React frontend

### Components and state
A React **component** is a function that returns what to show (JSX). **State** (`useState`) is data that, when
changed, makes React re-render. **Effects** (`useEffect`) run side effects such as fetching data after render.

```jsx
const [orders, setOrders] = useState(null);
useEffect(() => { api.get('/orders').then((d) => setOrders(d.orders)); }, []);
if (!orders) return <Spinner />;
```

### Routing
`client/src/App.jsx` uses React Router: changing pages swaps components **without reloading** the page (a
Single-Page App). Nested routes wrap private pages in `ProtectedRoute`/`AdminRoute`.

### Global state with Context
`AuthContext` (who is logged in) and `CartContext` (the cart) are **React Context** providers wrapped around the app
in `main.jsx`. Any component can call `useAuth()` or `useCart()` instead of passing props through every level.

- On start-up `AuthContext` turns a saved token back into a user by calling `/auth/me`.
- `CartContext` mirrors the server's cart. Every change returns the full recalculated cart, so the UI never does
  money maths. It also exposes `ready` so pages don't act on a not-yet-loaded cart (see BUG-001 in
  `docs/BUG_REPORTS.md` — a real bug the E2E tests caught).

### Filters in the URL
`Catalog.jsx` keeps filters in the query string (`/shop?category=pots&sort=price_asc`) via `useSearchParams`.
Benefits: shareable links, the Back button works, and a page refresh keeps your filters.

### `data-testid`
Interactive elements have attributes like `data-testid="add-to-cart"`. Tests select by these instead of CSS classes
or text, so restyling or rewording the UI doesn't break tests.

## 8. How the API tests work (Jest + Supertest)

- **Jest** is the test runner: `describe` groups tests, `it`/`test` defines one, `expect(x).toBe(y)` asserts.
- **Supertest** sends HTTP requests to the Express app **in memory** (no real port), and lets you assert on the
  response.

```js
it('returns 403 for a customer', async () => {
  const token = await login(JANE);
  const res = await api().post('/api/products').set(bearer(token)).send(newProduct);
  expect(res.status).toBe(403);
});
```

### Keeping tests independent
- `tests/setup/env.js` points the app at a **separate database** (`test.db`) so tests never touch your dev data.
- `tests/setup/globalSetup.js` deletes and recreates that database before the run.
- Each file calls `resetDb()` (our seed function) in `beforeAll` or `beforeEach`, so every test starts from a known
  state and the order tests run in doesn't matter.
- `--runInBand` runs files one after another because they share one SQLite file.

### What we test (the "arrange / act / assert" pattern)
Every test arranges data, performs one action, and asserts the result — including the **unhappy paths**: invalid
input (400), no token (401), wrong role (403), missing (404), conflicts (409), declined payment (402). For a QA role,
showing that you test the edges and error handling matters as much as the happy path.

There are also pure **unit tests** (`unit.test.js`) for functions with no database: Luhn check, card expiry and
totals.

Run them: `npm test`. Coverage: `npm run test:coverage -w server`.

## 9. How the Playwright E2E tests work

End-to-end tests drive a **real browser** through the real UI, API and database, the way a user would.

### Playwright basics
```js
await page.goto('/shop');
await page.getByTestId('search-input').fill('monstera');
await page.getByTestId('search-button').click();
await expect(page.getByTestId('product-name')).toHaveText(['Monstera Deliciosa']);
```

`expect(locator)` assertions **auto-wait** (retry until true or timeout), which avoids flaky `sleep()` calls.

### Page Object Model (POM)
Instead of repeating selectors in every test, each page has a class in `e2e/pages/` that knows how to use it:

```js
class LoginPage extends BasePage {
  async login(email, password) {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }
}
```

Tests read like user stories — `await loginPage.login(ADMIN.email, ADMIN.password)` — and if the login form changes,
you update **one** class.

### Fixtures
`e2e/fixtures/test.js` extends Playwright's `test` with ready-made page objects and an `api` helper. The helper
**arranges** data through the API (register a user, place an order, set stock) so each UI test only exercises the
journey it's about. `loginAs(token)` logs a browser in by writing the token to `localStorage` — much faster than
filling the login form every time (the login form itself is still tested in `auth.spec.js`).

### Servers and data
`playwright.config.js` has a `webServer` section that starts the API with a **fresh `e2e.db`**
(`server/scripts/start-e2e.js`) and the Vite client before the tests. Tests run with one worker because they share
that database, and use unique emails so they never clash. They were run with `--repeat-each=3` to prove they are not
flaky.

### Debugging
- `npx playwright test --ui` — interactive runner with time-travel.
- `npx playwright test --headed` — watch the browser.
- `npm run test:e2e:report` — HTML report with screenshots, videos and traces of failures.

## 10. CI with GitHub Actions

`.github/workflows/ci.yml` runs on every push and pull request, on a fresh Ubuntu machine:

1. **Lint & build** — `npm ci`, ESLint, production build of the client.
2. **API tests** — Jest with coverage (report uploaded as an artifact).
3. **E2E tests** — installs Chromium, runs Playwright, and **always** uploads the HTML report so you can download it
   from the run page even when tests fail.

`npm ci` installs exactly what's in `package-lock.json`, so CI uses the same versions as your machine. A green tick on
the commit means "this version is safe to merge".

### Deployment (Render)
In production there is no Vite dev server. `npm run build` turns the React code into plain static files in
`client/dist`, and Express serves them (`server/src/app.js`). Any non-`/api` URL gets `index.html`, a "SPA fallback",
so React Router can show `/shop` or `/orders/5` even when the page is loaded directly. Because the website and API
share one origin, no CORS setup is needed and only one free service runs. Render's free disk is wiped on every
restart, so `server/scripts/start-prod.js` creates the tables and seeds demo data on start-up. A CI job runs exactly
the same build and start commands, so a green CI means the deploy should work. Step-by-step: [DEPLOYMENT.md](DEPLOYMENT.md).

## 11. Exercises to practise

Small, real changes are the fastest way to learn. Try these, and write a test for each:

1. Add a `GET /api/products?featured=true` filter (add a `featured` Boolean column; then run `npx prisma db push` inside `server/`).
2. Show "You save $X" when an order qualifies for free shipping.
3. Add a "Wishlist" — new model, three endpoints, a page, an E2E test.
4. Make the low-stock threshold configurable through `.env`.
5. Add a Playwright test that checks the catalog on a phone viewport (`devices['iPhone 13']`).
6. Make a test fail on purpose, read the Playwright HTML report and trace, then fix it.

## 12. Interview questions with answers

**1. Walk me through what happens when a customer places an order.**
The checkout form posts shipping and card details to `POST /api/orders` with the JWT in the `Authorization` header.
`authenticate` verifies the token and loads the user; zod validates the body. The payment simulator checks the card
(Luhn, expiry, decline rule). Then a Prisma transaction decrements each product's stock with a conditional
`UPDATE … WHERE stock >= qty`, creates the order with snapshot line items, and clears the cart. If any step fails the
transaction rolls back. The API returns 201 with the order, and the client navigates to the confirmation page.

**2. How do you prevent overselling when two people buy the last item at once?**
By making the check and the write a single atomic database operation rather than read-then-write in application code.
`updateMany({ where: { id, stock: { gte: qty } }, data: { stock: { decrement: qty } } })` becomes one SQL `UPDATE`
with the condition in its `WHERE`; only one concurrent request can match. If `count` is 0 we throw, which rolls back
the whole transaction. I have a test that fires two checkouts concurrently and asserts exactly one 201 and one 409 and
a final stock of 0.

**3. How does authentication work, and why JWT?**
Passwords are hashed with bcrypt (salted, slow). On login we issue a signed JWT containing the user id and role. The
client sends it as a Bearer token; middleware verifies the signature and expiry and loads the user. JWTs are
stateless and easy to use across services. Trade-offs: they can't easily be revoked before expiry, so I reload the
user from the DB on each request (a deleted user is locked out immediately) and keep expiry reasonable; in production
I'd use short-lived access tokens plus refresh tokens or httpOnly cookies.

**4. How are admin routes protected? Isn't hiding the Admin link enough?**
No — the UI can be bypassed with any HTTP client. Every admin endpoint runs `authenticate` and `requireAdmin` on the
server, applied once to the whole `/admin` router so nothing is forgotten. Customers get 403, guests 401. Hiding the
link and the `AdminRoute` guard are only UX. Tests check 401/403 on every admin endpoint, and also that a user can't
make themselves admin through registration or the profile endpoint (mass assignment).

**5. What's the difference between 401 and 403? Which other status codes do you use?**
401 means not authenticated (missing or invalid token); 403 means authenticated but not permitted. I also use 400 for
validation errors, 402 for a declined payment, 404 for missing resources — and for another customer's order, so we
don't reveal it exists — 409 for conflicts like insufficient stock, duplicate email or illegal status changes, 201 for
creation and 204 for deletes.

**6. Why store prices as integer cents?**
Binary floating point can't represent most decimal fractions exactly, so sums drift (`0.1 + 0.2 !== 0.3`). Integers
are exact; we only convert to dollars for display. Order items also snapshot the unit price so historical orders
don't change when an admin updates a price.

**7. What is an ORM and why use Prisma?**
An ORM maps database tables to objects in code. Prisma gives a schema file as single source of truth, generates a
type-aware client, writes parameterised SQL (protection against SQL injection), handles relations and transactions,
and makes switching from SQLite to PostgreSQL mostly a config change. The trade-off is less control over exact SQL and
an extra abstraction to learn; for complex reporting you can still drop to raw SQL.

**8. How did you structure your tests, and why both API and E2E tests?**
It follows the test pyramid: a few unit tests for pure logic, many API tests (fast, precise, cover every status code
and business rule, including concurrency and rollback), and fewer E2E tests for critical user journeys through the
real browser. API tests catch logic bugs quickly; E2E tests catch integration problems the API tests can't — for
example the E2E suite found a bug where reloading the checkout page redirected to the cart because the cart hadn't
loaded yet.

**9. What is the Page Object Model and what problem does it solve?**
Each page gets a class encapsulating its selectors and actions. Tests call intent-level methods like
`checkoutPage.fillPayment()`. It removes duplication, makes tests readable, and when the UI changes you update one
class. I combined it with `data-testid` selectors and Playwright fixtures that inject page objects and an API helper
for test-data setup.

**10. How do you keep tests reliable and independent (not flaky)?**
Separate databases for dev, API tests and E2E tests; reset to a known seed before tests; each E2E test creates its own
user with a unique email and arranges data through the API; Playwright's auto-waiting assertions instead of sleeps;
selectors via `data-testid`; tests written to be idempotent; and I verified stability with `--repeat-each=3`. On
failure, CI keeps traces, screenshots and videos in the HTML report.

**11. How do you validate input, and why on the server if the form already checks it?**
With zod schemas in a `validate` middleware for body, query and params. It returns 400 with field-level details,
coerces types (query strings to numbers) and strips unknown fields. Client-side checks are for user experience only;
anyone can send requests directly to the API, so the server must validate everything itself.

**12. If you had more time, what would you improve?**
Real payments with Stripe and webhooks; httpOnly cookie sessions with refresh tokens and rate-limited login; Prisma
migrations with a hosted PostgreSQL and a deployment pipeline; image uploads; TypeScript and an OpenAPI spec generated
from the zod schemas; and more testing — accessibility checks with axe, visual regression, cross-browser and mobile
runs in CI, and a load test on checkout.

## 13. Glossary

| Term | Meaning |
| --- | --- |
| API | The set of URLs the server offers for programs to call |
| REST | Style of API using URLs for resources and HTTP methods for actions |
| JSON | Text format for data: `{ "name": "Snake Plant" }` |
| Middleware | A function that runs on a request before (or after) the main handler |
| JWT | Signed token proving who you are |
| Hash / salt | One-way scrambling of a password / random data added so equal passwords hash differently |
| ORM | Library mapping database tables to code objects |
| Transaction | Group of DB operations that all succeed or all roll back |
| Race condition | Bug where the result depends on the timing of concurrent operations |
| Idempotent | Doing it twice has the same effect as doing it once |
| SPA | Single-Page App: one HTML page, JavaScript swaps the views |
| CORS | Browser rule controlling which websites may call an API |
| CI | Continuous Integration: automatically test every change |
| POM | Page Object Model: one class per page for UI tests |
| Flaky test | A test that sometimes passes and sometimes fails without code changes |
