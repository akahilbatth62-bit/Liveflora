# LiveFlora — Test Plan

| | |
| --- | --- |
| **Project** | LiveFlora online plant nursery |
| **Document version** | 1.0 |
| **Last updated** | 2026-12-04 |
| **Author** | QA / Full-stack developer |
| **Status** | Approved — executed in CI on every push |

## 1. Purpose

This plan describes how LiveFlora is tested: what is in scope, the strategy and test levels, environments, entry and
exit criteria, risks, and how requirements trace to automated tests. Its goal is confidence that customers can buy
plants reliably, that inventory is always correct, and that admin-only functions are protected.

## 2. Scope

### 2.1 In scope

| Area | Features |
| --- | --- |
| Authentication | Sign up, login, logout, JWT validation, password hashing, profile & saved address |
| Catalog | Categories, search, filters (category, price, care level, in stock), sorting, pagination, product detail, stock status |
| Cart | Add / update / remove, per-user persistence, stock limits |
| Checkout | Simulated payment (valid, declined, invalid, expired), shipping validation, order creation, **transactional stock decrement** |
| Orders | History, detail, tracking, customer cancellation, data isolation between customers |
| Admin | Dashboard metrics, product CRUD, stock/price update, order status workflow, cancellation with restock, user management, role changes |
| Security | 401 vs 403, role checks on every admin endpoint, mass-assignment protection, no password hashes in responses |

### 2.2 Out of scope

- Real payment processing (payment is simulated by design).
- Email delivery, performance/load testing, penetration testing.
- Browsers other than Chromium (Firefox/WebKit are listed as a future improvement).

## 3. Test strategy (test pyramid)

```
          ▲  E2E (Playwright, 29)        – real browser, full user journeys
         ▲▲▲ API / integration (Jest+Supertest, 78) – HTTP + real SQLite DB
       ▲▲▲▲▲ Unit (Jest, 9)              – pure functions (payment, totals)
```

| Level | Tool | What it proves | Data strategy |
| --- | --- | --- | --- |
| Unit | Jest | Luhn check, card expiry, decline rule, shipping/totals maths | No I/O |
| API / integration | Jest + Supertest | Every endpoint: happy paths, validation (400), auth (401/403), not found (404), conflicts (409), payment (402), transactions and concurrency | Separate `test.db`; reseeded in `beforeAll`/`beforeEach` → independent, order-free tests |
| End-to-end | Playwright, Page Object Model | The key journeys work through the real UI + API + DB together | Fresh `e2e.db` seeded at start; tests create their own users via the API (unique emails) so they never depend on each other |
| Static | ESLint | Code-level defects (unused vars, hook dependency mistakes) | — |

**Techniques used:** equivalence partitioning and boundary values (stock = 0, stock = exact quantity, quantity
stock + 1, price range edges, password length 7/8), state-transition testing (order statuses), negative testing
(invalid tokens, wrong roles, malformed JSON), concurrency testing (two simultaneous checkouts for the last items),
and data-isolation testing (another customer's orders).

## 4. Test environments

| Environment | How | Database |
| --- | --- | --- |
| Local dev | `npm test`, `npm run test:e2e` on Windows / macOS / Linux, Node 22 | SQLite files `test.db`, `e2e.db` (never the dev DB) |
| CI | GitHub Actions, `ubuntu-latest`, Node 22, Chromium | Same, created fresh per run |
| Production-like | CI job running Render's exact build/start commands; E2E suite against the built app served by Express | `prod.db` / `e2e.db`, auto-seeded on start |

Artifacts: Playwright HTML report (`playwright-report`), traces/videos/screenshots on failure, Jest coverage report.

## 5. Entry and exit criteria

**Entry:** feature code merged to a branch, app builds, lint passes, seed script runs.

**Exit (definition of done for a release):**
- 100% of automated tests pass in CI (no skipped or quarantined tests).
- No open **Critical** or **Major** defects; Minor defects documented with a workaround.
- Every requirement in the traceability matrix has at least one passing automated test.

## 6. Traceability matrix (requirements → tests)

| ID | Requirement | API tests (`server/tests`) | E2E tests (`e2e/tests`) |
| --- | --- | --- | --- |
| R1 | Sign up / login / logout, hashed passwords | `auth.test.js` — register 201 + bcrypt hash, duplicate 409, invalid 400, login 200/401, no user enumeration | `auth.spec.js` — sign up & log out; weak password; wrong password; admin login |
| R2 | Protected routes, JWT | `auth.test.js` — no token 401, tampered token 401; `admin.test.js` — deleted user's token rejected | `admin.spec.js` — guest redirected to login |
| R3 | Profile with saved address | `auth.test.js` — profile update ignores `role`; `orders.test.js` — `saveAddress` | `cart-checkout.spec.js` — saved address pre-fills checkout |
| R4 | Catalog search, filters, sorting | `products.test.js` — pagination, category, case-insensitive search, price range + sort, care level + in stock, invalid query 400 | `catalog.spec.js` — category filter, search & empty state, sort, care + in-stock |
| R5 | Product detail with care info & live stock | `products.test.js` — by slug, 404 | `catalog.spec.js` — care info, "Out of stock" disables button; `admin.spec.js` — stock change visible |
| R6 | Cart CRUD, per user, stock limit | `cart.test.js` — add, merge, 409 over stock / out of stock, update, remove, per-user isolation, decrease allowed after stock drop | `cart-checkout.spec.js` — add/qty/remove; stock limit; stock-drop warning |
| R7 | Checkout, simulated payment, confirmation | `orders.test.js` — 201, empty cart 400, declined 402, invalid card 400; `unit.test.js` | `cart-checkout.spec.js` — full checkout & confirmation; declined card |
| R8 | Stock decreases immediately; transaction | `orders.test.js` — stock decremented, rollback of whole order on partial failure, concurrent race never oversells | `cart-checkout.spec.js` — stock decreases after purchase |
| R9 | Order history & tracking | `orders.test.js` — only own orders, 404 for others, admin can view | `orders.spec.js` — history & tracker; cannot open another's order |
| R10 | Cancellation restores stock | `orders.test.js` — customer cancel PLACED; 409 when PROCESSING; `admin.test.js` — admin cancel restores | `orders.spec.js` — customer cancel; `admin.spec.js` — admin cancel |
| R11 | Admin dashboard | `admin.test.js` — totals exclude cancelled, counts, low stock | `admin.spec.js` — dashboard & low-stock alert |
| R12 | Admin product CRUD, stock & price | `products.test.js` — create 201, invalid 400, unknown category 400, patch, delete keeps order history, 404 | `admin.spec.js` — update stock, update price, create product |
| R13 | Admin order status workflow | `admin.test.js` — full forward path, illegal 409, unknown status 400, shipped can't cancel, 404 | `admin.spec.js` — Processing → Shipped seen by customer |
| R14 | Admin user management | `admin.test.js` — list without hashes, create + promote, self-protection, delete rules | `admin.spec.js` — add user & promote |
| R15 | Role-based access | `admin.test.js` — 403 customer / 401 guest on admin routes; `products.test.js` — 401/403 on create | `admin.spec.js` — customer sees "Access denied"; API 403 |

## 7. Manual / exploratory test charters

Automation covers regression; these short exploratory sessions (30 min each) look for what scripts miss:

1. **Responsive layout** — explore every page at 390 px, 768 px and 1280 px wide. Look for overflow, unreadable
   tables, unreachable buttons.
2. **Keyboard & accessibility** — complete a purchase using only the keyboard; check focus visibility, labels,
   and screen-reader names for icon buttons.
3. **Stock edge cases** — two browsers, same product with low stock, add to cart in both and check out in different
   orders; change stock from the admin panel in between.
4. **Bad input** — very long names, emoji, leading/trailing spaces, negative or decimal quantities typed directly.

## 8. Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Overselling inventory under concurrent checkouts | High | Conditional atomic `UPDATE … WHERE stock >= qty` inside a transaction; dedicated concurrency test |
| Privilege escalation (customer → admin) | High | Server-side `requireAdmin` on a router; zod strips unknown fields; tests for 401/403 and mass assignment |
| Flaky E2E tests due to shared data | Medium | Single worker, data arranged per test via API, unique emails, tests made idempotent (verified with `--repeat-each=3`) |
| SQLite vs PostgreSQL behaviour differences | Medium | No DB-specific features; case-insensitive search abstracted in `db.js` |

## 9. Defect management

Defects are logged in the format shown in [BUG_REPORTS.md](BUG_REPORTS.md) with severity
(Critical / Major / Minor / Trivial) and priority (P1–P4). Every fixed defect gets a regression test that fails before
the fix and passes after it.

## 10. How to run

```bash
npm run lint
npm test                 # unit + API
npm run test:e2e         # E2E (Chromium)
npm run test:e2e:report  # HTML report
```
