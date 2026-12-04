# LiveFlora — Bug Reports

Real defects found while building and testing LiveFlora, written up in a standard QA format.
Each fix came with a regression test.

**Severity scale:** Critical (data loss/security, no workaround) · Major (core feature broken) · Minor (feature works
with a workaround or degraded UX) · Trivial (cosmetic).
**Priority scale:** P1 (fix now) → P4 (fix when convenient).

---

## BUG-001 — Refreshing the Checkout page redirects the user to the Cart page

| Field | Value |
| --- | --- |
| **ID** | BUG-001 |
| **Title** | Reloading `/checkout` (or opening it directly) redirects to `/cart` even though the cart has items |
| **Reported by** | Automated E2E suite (`cart-checkout.spec.js` — "a declined card shows an error and keeps the cart") |
| **Date** | 2026-12-04 |
| **Component** | Client — `CartContext.jsx`, `Checkout.jsx` |
| **Environment** | Chromium 1.63 (Playwright), Windows 11 / Ubuntu 24.04, Node 22, local dev servers |
| **Severity** | Major |
| **Priority** | P1 |
| **Status** | ✅ Fixed in commit "fix(client): wait for cart to load before redirecting from cart/checkout" |

**Preconditions:** Logged in as a customer with at least one item in the cart.

**Steps to reproduce:**
1. Add "Aloe Vera" to the cart.
2. Navigate to `http://localhost:5173/checkout`.
3. Press **F5** to reload the page (or paste the URL into a new tab).

**Expected result:** The checkout form is displayed with the order summary of the cart items.

**Actual result:** The page immediately redirects to `/cart`. The user can never reach checkout through a direct
link or after a refresh.

**Root cause:** On a full page load `CartContext` starts with an empty cart while `GET /api/cart` is in flight.
`Checkout` treats "0 items" as "cart is empty" and renders `<Navigate to="/cart">` before the real cart arrives.

**Fix:** `CartContext` now records which user the loaded cart belongs to and exposes `ready`. `Checkout` and `Cart`
show a spinner until `ready` is true.

**Regression tests:** `cart-checkout.spec.js` — "a declined card shows an error and keeps the cart" and
"a saved profile address pre-fills checkout" both open `/checkout` directly.

---

## BUG-002 — Admin is sent to the home page instead of the Admin Dashboard after logging in

| Field | Value |
| --- | --- |
| **ID** | BUG-002 |
| **Title** | After a successful admin login the app lands on `/` instead of `/admin` |
| **Reported by** | Manual exploratory testing (screenshot review) |
| **Date** | 2026-12-04 |
| **Component** | Client — `Login.jsx`, `Register.jsx` |
| **Environment** | Chrome 131, Windows 11; Chromium (Playwright), Ubuntu |
| **Severity** | Minor |
| **Priority** | P2 |
| **Status** | ✅ Fixed |

**Preconditions:** Logged out. Seeded admin account `admin@liveflora.com / Admin123!`.

**Steps to reproduce:**
1. Go to `/login`.
2. Enter the admin credentials and click **Log in**.

**Expected result:** The admin is taken to the Admin Dashboard (`/admin`), as specified.

**Actual result:** The URL briefly changes to `/admin`, then the page settles on the home page `/`.

**Root cause:** Two redirects raced each other. `handleSubmit` called `navigate('/admin')`, but setting the user also
re-rendered the page, where `if (user) return <Navigate to="/" />` fired a second navigation that won.

**Fix:** A single source of truth for the redirect: the render-time `<Navigate>` now chooses the destination
(`from` location → `/admin` for admins → `/shop` for customers), and `handleSubmit` no longer navigates.

**Regression test:** `auth.spec.js` — "admin login lands on the admin dashboard" asserts `toHaveURL(/\/admin$/)`.

---

## BUG-003 — Customer cannot reduce cart quantity after stock drops below it

| Field | Value |
| --- | --- |
| **ID** | BUG-003 |
| **Title** | `PATCH /api/cart/items/:id` returns 409 for quantity **decreases** when stock is lower than the cart quantity; cart shows no warning |
| **Reported by** | Exploratory testing — stock edge-case charter |
| **Date** | 2026-12-04 |
| **Component** | Server — `cartController.updateItem`; Client — `Cart.jsx` |
| **Environment** | API on Node 22 + SQLite; Chrome 131 |
| **Severity** | Major |
| **Priority** | P2 |
| **Status** | ✅ Fixed in commit "fix: warn when cart quantity exceeds stock and allow lowering it" |

**Preconditions:** Customer has 5 × "Zebra Haworthia" in their cart. Product stock is 10.

**Steps to reproduce:**
1. As admin, set "Zebra Haworthia" stock to **3** (or another customer buys 7).
2. As the customer, open `/cart`.
3. Click **−** to reduce the quantity from 5 to 4.

**Expected result:** The cart shows that only 3 are available; reducing the quantity is allowed; checkout is
blocked until the quantity is ≤ 3.

**Actual result:**
- No warning is shown; the cart looks valid.
- Clicking **−** shows "Only 3 of "Zebra Haworthia" available" and the quantity stays at 5 — the API rejects every
  update above the stock, *including decreases*.
- The customer only finds out at checkout (409) and must remove the item entirely.

**Root cause:** `updateItem` validated the *new* quantity against stock for every change instead of only for
increases.

**Fix:**
- API: stock is only checked when the quantity **increases**.
- UI: each line shows "Only N left — please lower the quantity" and the checkout button is disabled while any line
  exceeds stock.

**Regression tests:**
- API — `cart.test.js` "still allows lowering the quantity after stock dropped below it".
- E2E — `cart-checkout.spec.js` "cart warns and blocks checkout when stock drops below the cart quantity".

**Evidence:** Playwright trace / screenshot available in the CI `playwright-report` artifact when a run fails.
