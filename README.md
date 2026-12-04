# 🌿 LiveFlora — Online Plant Nursery

[![CI](https://github.com/akahilbatth62-bit/liveflora/actions/workflows/ci.yml/badge.svg)](https://github.com/akahilbatth62-bit/liveflora/actions/workflows/ci.yml)

LiveFlora is a full-stack e-commerce web app for an online plant nursery. Customers browse and buy plants and
gardening accessories (tools, soil, pots, fertilizer); administrators manage products, inventory, orders and users.

It is a portfolio project built to show **full-stack development and QA skills**: a REST API with a real SQL
database and transactions, a React single-page app, role-based security, and a layered automated test suite
(87 API tests + 29 end-to-end tests) running in CI on every push.

> New to the codebase or re-learning web development? Start with **[LEARNING.md](LEARNING.md)** — it explains the
> whole project step by step and ends with 12 interview questions and answers.

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Database schema (ERD)](#database-schema-erd)
- [Live demo & deployment](#live-demo--deployment)
- [Getting started on Windows](#getting-started-on-windows)
- [Demo accounts](#demo-accounts)
- [npm scripts](#npm-scripts)
- [API endpoints](#api-endpoints)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Screenshots](#screenshots)
- [Future improvements](#future-improvements)

---

## Features

### Customers
- **Accounts** — sign up, log in, log out; profile with a saved shipping address. Passwords are hashed with bcrypt;
  sessions use JWTs; private pages are protected on both the client and the server.
- **Catalog** — six categories (Indoor Plants, Outdoor Plants, Succulents, Tools, Soil & Fertilizer, Pots), text
  search, filters (category, price range, care level, in stock), sorting and pagination. Filters live in the URL so
  views are shareable.
- **Product pages** — care info (sunlight, watering, difficulty) and live stock status ("In stock", "Only 3 left",
  "Out of stock").
- **Cart** — add / remove / change quantity; stored in the database per user (follows you across devices);
  the server refuses quantities above available stock and the cart warns if stock drops later.
- **Checkout** — simulated card payment (Luhn + expiry validation, a test card that always declines), order
  confirmation, and **stock is decremented atomically inside a database transaction** so inventory never oversells.
- **Orders** — order history and a visual tracker: Placed → Processing → Shipped → Delivered (or Cancelled).
  Customers can cancel an order while it is still *Placed*.

### Administrators (role-based, admin-only routes)
- **Dashboard** — total sales, order count, orders by status, low-stock alerts, recent orders.
- **Products** — create, edit, delete; quick inline editing of stock and price.
- **Orders** — view/filter all orders, move them through a validated status workflow, cancel (restores stock).
- **Users** — view, add, delete users and change roles (with guard rails: an admin cannot demote or delete
  themselves; users with orders cannot be deleted).

### Quality
- Centralised error handling with consistent JSON errors and correct HTTP status codes (400/401/402/403/404/409).
- Input validation on every endpoint with **zod** (also blocks mass-assignment such as `role: "ADMIN"`).
- Seed script with 32 realistic products, demo users and orders.
- [Test plan](docs/TEST_PLAN.md) and [bug reports](docs/BUG_REPORTS.md) written in a professional QA format.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 7, React Router 7, plain responsive CSS (custom properties) |
| Backend | Node.js 22, Express 5 |
| Database | Prisma ORM 6 · SQLite for local dev (portable to PostgreSQL/MySQL) |
| Auth & security | JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, CORS allow-list |
| Validation | zod |
| API tests | Jest + Supertest |
| E2E tests | Playwright (Page Object Model) |
| Quality | ESLint 9 (flat config) |
| CI | GitHub Actions — lint & build, API tests, E2E tests with HTML report artifact |

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React SPA<br/>(pages, components)"]
        CTX["AuthContext / CartContext"]
        APIC["api/client.js<br/>fetch + JWT header"]
        UI --> CTX --> APIC
    end

    subgraph Vite["Vite dev server :5173"]
        PROXY["/api proxy"]
    end

    subgraph Server["Express API :4000"]
        MW["Middleware<br/>helmet · cors · json"]
        R["Routes"]
        AUTH["authenticate<br/>requireAdmin"]
        VAL["validate (zod)"]
        C["Controllers"]
        S["Services<br/>checkout · order status"]
        EH["Central error handler"]
        MW --> R --> AUTH --> VAL --> C --> S
        C -. errors .-> EH
        S -. errors .-> EH
    end

    DB[("SQL database<br/>SQLite / PostgreSQL")]

    APIC -- "HTTP JSON" --> PROXY --> MW
    S -- "Prisma Client" --> DB
    C -- "Prisma Client" --> DB
```

**Request flow example — placing an order:** `Checkout.jsx` → `api.post('/orders')` → Vite proxy → Express →
`authenticate` (verifies JWT, loads user) → `validate(checkout)` → `orderController.create` →
`orderService.checkout` runs one Prisma `$transaction` that decrements stock with a conditional update, creates the
order and its items, and empties the cart → `201 Created` → the UI navigates to the confirmation page.

## Database schema (ERD)

```mermaid
erDiagram
    USER ||--o{ CART_ITEM : has
    USER ||--o{ ORDER : places
    CATEGORY ||--o{ PRODUCT : contains
    PRODUCT ||--o{ CART_ITEM : "is in"
    PRODUCT |o--o{ ORDER_ITEM : "snapshotted in"
    ORDER ||--|{ ORDER_ITEM : contains

    USER {
        int id PK
        string email UK
        string passwordHash
        string name
        string role "CUSTOMER | ADMIN"
        string addressLine1
        string city
        string postalCode
        string country
    }
    CATEGORY {
        int id PK
        string name UK
        string slug UK
        boolean isPlant
    }
    PRODUCT {
        int id PK
        string name
        string slug UK
        int priceCents
        int stock
        string careLevel "EASY | MODERATE | EXPERT"
        string sunlight
        string watering
        int categoryId FK
    }
    CART_ITEM {
        int id PK
        int userId FK
        int productId FK
        int quantity
    }
    ORDER {
        int id PK
        int userId FK
        string status "PLACED..CANCELLED"
        int subtotalCents
        int shippingCents
        int totalCents
        string shippingLine1
        string paymentLast4
        datetime createdAt
    }
    ORDER_ITEM {
        int id PK
        int orderId FK
        int productId FK "nullable"
        string productName
        int unitPriceCents
        int quantity
    }
```

Design notes: money is stored as **integer cents**; `CART_ITEM` has a unique `(userId, productId)` pair; order items
**snapshot** the product name and price (prices change, history must not); deleting a product sets
`ORDER_ITEM.productId` to `NULL` instead of deleting order history.

## Live demo & deployment

LiveFlora deploys to **Render's free plan** as a single web service: Express serves both the API and the built React
app. SQLite runs inside the service and the demo data is **re-seeded automatically on every start** (the free plan's
disk is temporary). Setup is described in [`render.yaml`](render.yaml); the beginner walkthrough is in
**[DEPLOYMENT.md](DEPLOYMENT.md)**.

> Live URL: _add your `https://<name>.onrender.com` link here after deploying._ The free service sleeps when idle,
> so the first load can take up to a minute.

## Getting started on Windows

### Prerequisites
1. **Node.js 20 or 22 LTS** — download the Windows installer from <https://nodejs.org> (includes npm).
   Check in a new terminal: `node -v` and `npm -v`.
2. **Git for Windows** — <https://git-scm.com/download/win>.
3. A terminal: **PowerShell** or **Command Prompt** (or the VS Code terminal).

No database server is needed — SQLite is a single file created automatically.

### Setup (PowerShell)
```powershell
git clone https://github.com/akahilbatth62-bit/liveflora.git
cd liveflora

# 1. Install dependencies, create server\.env from .env.example (if missing),
#    create the SQLite database and load demo data
npm run setup

# 2. Start the API (http://localhost:4000) and the website (http://localhost:5173) together
npm run dev
```

Open **http://localhost:5173** in your browser. Press `Ctrl + C` in the terminal to stop both servers.

> **Tip:** to reset the demo data at any time, run `npm run seed`.
> If PowerShell blocks `npm` scripts with an "execution policy" error, run
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or use Command Prompt.

### Switching to PostgreSQL or MySQL
1. In `server/prisma/schema.prisma` change `provider = "sqlite"` to `"postgresql"` (or `"mysql"`).
2. In `server/.env` set e.g. `DATABASE_URL="postgresql://user:password@localhost:5432/liveflora"`.
3. Run `npm run setup -w server` (or `npm run db:setup -w server`).

The schema avoids database-specific features (enum-like values are validated strings) and the code handles the one
SQLite/PostgreSQL difference (case-insensitive search) in `server/src/db.js`.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@liveflora.com` | `Admin123!` |
| Customer | `jane@example.com` | `Customer123!` |
| Customer | `sam@example.com` | `Customer123!` |

**Test cards (simulated payment):** `4242 4242 4242 4242` succeeds · `4000 0000 0000 0002` is declined ·
any future expiry (e.g. `12/30`) and any 3-digit CVC.

## npm scripts

Run from the repository root:

| Script | What it does |
| --- | --- |
| `npm run setup` | Install dependencies, create `server/.env` if missing, create the database and seed it |
| `npm run dev` | Start API + client together (with auto-reload) |
| `npm run seed` | Wipe and re-seed the database with demo data |
| `npm run lint` | ESLint over server, client and tests (fails on warnings) |
| `npm test` | Jest + Supertest API tests (uses a separate `test.db`) |
| `npm run test:e2e` | Playwright E2E tests (starts its own servers and `e2e.db`) |
| `npm run test:e2e:report` | Open the last Playwright HTML report |
| `npm run test:all` | Lint, API tests and E2E tests |
| `npm run build` | Production build of the client into `client/dist` |
| `npm start` | Production start (what Render runs): create DB, seed if empty, serve API + built client on `$PORT` |
| `npm run test:e2e:prod` | Build, then run the E2E suite against the production server |

## API endpoints

Base URL: `http://localhost:4000/api`. Auth = send `Authorization: Bearer <token>`.
Errors always look like `{ "error": { "message": "...", "details": [ { "field", "message" } ] } }`.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/health` | Public | Health check |
| POST | `/auth/register` | Public | Create a customer account → `201 { token, user }` |
| POST | `/auth/login` | Public | Log in → `{ token, user }` |
| GET | `/auth/me` | User | Current user |
| PUT | `/profile` | User | Update name, phone and shipping address |
| GET | `/categories` | Public | List categories with product counts |
| GET | `/products` | Public | List products. Query: `search, category, minPrice, maxPrice, careLevel, inStock, sort, page, limit` |
| GET | `/products/:idOrSlug` | Public | Product details |
| POST | `/products` | Admin | Create a product |
| PATCH | `/products/:id` | Admin | Update any fields (e.g. `{ "stock": 20 }`, `{ "priceCents": 1299 }`) |
| DELETE | `/products/:id` | Admin | Delete a product (`204`) |
| GET | `/cart` | User | Cart with server-calculated subtotal, shipping and total |
| POST | `/cart/items` | User | Add `{ productId, quantity }` (`409` if above stock) |
| PATCH | `/cart/items/:productId` | User | Set quantity |
| DELETE | `/cart/items/:productId` | User | Remove an item |
| DELETE | `/cart` | User | Empty the cart |
| POST | `/orders` | User | Checkout `{ shipping, payment, saveAddress? }` → `201`; `402` declined; `409` out of stock |
| GET | `/orders` | User | My orders |
| GET | `/orders/:id` | Owner / Admin | Order details (`404` for other users' orders) |
| POST | `/orders/:id/cancel` | Owner / Admin | Cancel a *Placed* order and restore stock |
| GET | `/admin/dashboard` | Admin | Sales, counts, orders by status, low stock, recent orders |
| GET | `/admin/orders` | Admin | All orders, optional `?status=` |
| PATCH | `/admin/orders/:id/status` | Admin | `{ status }` — validated transitions; cancelling restores stock |
| GET | `/admin/users` | Admin | All users (never includes password hashes) |
| POST | `/admin/users` | Admin | Create a user with a role |
| PATCH | `/admin/users/:id/role` | Admin | `{ role: "CUSTOMER" \| "ADMIN" }` |
| DELETE | `/admin/users/:id` | Admin | Delete a user (`409` if they have orders) |

**Status codes used:** `200` OK · `201` Created · `204` No Content · `400` validation error · `401` not logged in /
bad token · `402` payment declined · `403` not an admin · `404` not found · `409` conflict (stock, duplicate email,
illegal status change) · `500` unexpected error (details logged, never sent to the client).

## Testing

| Layer | Tool | Count | Location |
| --- | --- | --- | --- |
| Unit | Jest | 9 | `server/tests/unit.test.js` |
| API / integration | Jest + Supertest | 78 | `server/tests/*.test.js` |
| End-to-end | Playwright (Chromium) | 29 | `e2e/tests/*.spec.js` |

```powershell
npm test                 # unit + API tests (about 20 s)
npm run test:e2e         # E2E tests; first time only: npx playwright install chromium
npm run test:e2e:report  # open the HTML report
```

- API tests run against their own `server/prisma/test.db`, reseeded before each test file/test, so they are
  independent and repeatable. They cover auth, validation, permissions, the checkout transaction (including a
  concurrent "two customers race for the last item" test), order status rules and admin features.
- E2E tests use the **Page Object Model** (`e2e/pages`) and custom fixtures (`e2e/fixtures/test.js`) that arrange
  data through the API so each test only drives the journey it is about. Playwright starts the API with a fresh
  `e2e.db` and the Vite client automatically.
- CI (`.github/workflows/ci.yml`) runs lint + build, API tests (with coverage artifact), E2E tests (with the
  Playwright HTML report uploaded as an artifact), and a **production job** that runs Render's exact build and start
  commands, smoke-tests them, and runs the E2E suite against the production build, on every push and pull request.

See [docs/TEST_PLAN.md](docs/TEST_PLAN.md) for scope, strategy and the traceability matrix, and
[docs/BUG_REPORTS.md](docs/BUG_REPORTS.md) for bugs found during development.

## Project structure

```
liveflora/
├── client/                  React + Vite single-page app
│   └── src/
│       ├── api/client.js    the only place that calls the backend (adds the JWT)
│       ├── context/         AuthContext (who is logged in), CartContext
│       ├── components/      Navbar, ProductCard, OrderTracker, route guards…
│       ├── pages/           Home, Catalog, ProductDetail, Cart, Checkout, Orders…
│       │   └── admin/       Dashboard, products, orders, users
│       └── styles/          global.css (design tokens + responsive layout)
├── server/                  Express REST API
│   ├── prisma/              schema.prisma, seed.js, seedData.js
│   ├── src/
│   │   ├── config/          env + constants (roles, statuses, thresholds)
│   │   ├── middleware/      auth, validate, errorHandler
│   │   ├── validators/      zod schemas
│   │   ├── controllers/     request handlers
│   │   ├── services/        business logic (checkout transaction, order status)
│   │   ├── routes/          URL → middleware → controller table
│   │   ├── app.js           builds the Express app (imported by tests)
│   │   └── server.js        starts listening
│   └── tests/               Jest + Supertest
├── e2e/                     Playwright: pages/ (POM), fixtures/, tests/
├── docs/                    TEST_PLAN.md, BUG_REPORTS.md, screenshots/
├── .github/workflows/ci.yml
├── LEARNING.md              beginner's guide + interview questions
└── playwright.config.js
```

## Screenshots

| Home | Catalog |
| --- | --- |
| ![Home page](docs/screenshots/home.png) | ![Catalog with filters](docs/screenshots/shop.png) |
| **Product detail** | **Order tracking** |
| ![Product detail with care info](docs/screenshots/product.png) | ![Order tracker](docs/screenshots/order.png) |
| **Admin dashboard** | **Admin products** |
| ![Admin dashboard](docs/screenshots/admin-dashboard.png) | ![Admin product management](docs/screenshots/admin-products.png) |

_To refresh them, run the app and replace the files in `docs/screenshots/`._

## Future improvements

- **Real payments** with Stripe Checkout / Payment Intents and webhooks instead of the simulator.
- **httpOnly cookie sessions** (or short-lived access + refresh tokens) instead of a token in `localStorage`, plus
  rate limiting on login and password reset by email.
- **Product images** uploaded to cloud storage (S3/Cloudinary) instead of generated illustrations.
- **Database migrations** (`prisma migrate`) and a hosted PostgreSQL database so data survives restarts on Render.
- Wishlists, product reviews and ratings, discount codes, email notifications on status changes.
- Search improvements: full-text search, faceted counts, debounced live search.
- More testing: visual regression, accessibility checks with axe in Playwright, load testing the checkout,
  cross-browser runs (Firefox/WebKit) and mobile viewports in CI.
- TypeScript across client and server, and an OpenAPI/Swagger spec generated from the zod schemas.

---

Built as a portfolio project. Payments are simulated; no real orders are fulfilled.
