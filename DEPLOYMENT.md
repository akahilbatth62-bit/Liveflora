# 🚀 Deploying LiveFlora to Render (free)

This guide puts LiveFlora on the internet for free using [Render](https://render.com). No credit card or database
server is needed, and no command line is needed after the code is on GitHub.

## How the deployment works (read this first)

| Question | Answer |
| --- | --- |
| How many services? | **One** free *Web Service*. The Express server answers `/api/...` requests **and** serves the built React website for every other URL. |
| Which database? | **SQLite**, a single file (`server/prisma/prod.db`) inside the service. |
| What happens to data? | Render's free plan has **no permanent disk**. Every deploy, restart or wake-up from sleep starts with an empty disk, so the start-up script **recreates the database and loads the demo data automatically**. Orders and sign-ups made by visitors are temporary, which suits a portfolio demo. |
| Port? | Render tells the app which port to use in the `PORT` environment variable; `server/src/config/env.js` reads it. |
| Login secret? | `render.yaml` asks Render to generate a random `JWT_SECRET`. Nothing secret is stored in the repository. |
| Docker? | Not needed. Render runs Node.js natively. |

Relevant files: `render.yaml` (the "Blueprint" Render reads), `server/scripts/start-prod.js` (start-up script),
`server/src/app.js` (serves `client/dist`).

What Render does on each deploy:

```
Build:  npm ci --include=dev && npm run build     → installs packages, builds React into client/dist
Start:  npm start                                 → prisma db push (create tables)
                                                  → seed demo data if the database is empty
                                                  → start Express on $PORT
Check:  GET /api/health must answer 200           → then the new version goes live
```

---

## Step-by-step

### Step 1 — Make sure the code is on GitHub
The repository `akahilbatth62-bit/liveflora` already contains `render.yaml` on the `main` branch. If you use a fork
or your own copy, push it to GitHub first.

### Step 2 — Create a Render account
1. Go to <https://render.com> and click **Get Started**.
2. Choose **Sign up with GitHub**. This is the easiest option because Render can then see your repositories.
3. Confirm your email if asked.

### Step 3 — Create the service from the Blueprint
1. In the Render dashboard click **New +** (top right) → **Blueprint**.
2. Under *Connect a repository*, find **liveflora** and click **Connect**.
   - Don't see it? Click **Configure GitHub App** / **Configure account**, give Render access to the `liveflora`
     repository, then come back.
3. Render reads `render.yaml` and shows **1 service: `liveflora` (Web Service, Free)**.
4. Enter a **Blueprint Name**, e.g. `liveflora`, and make sure the branch is **main**.
5. Click **Apply** (or **Deploy Blueprint**).

### Step 4 — Wait for the first deploy (about 3–6 minutes)
1. Click the **liveflora** service, then open the **Logs** tab.
2. The build installs packages and builds the website. Then you should see:
   ```
   > Syncing database schema…
   > Empty database: seeding demo data…
   > Demo data ready. Admin login: admin@liveflora.com / Admin123!
   > Starting LiveFlora on port 10000 (NODE_ENV=production)
   ```
3. When the status at the top says **Live** (green), it's done.

### Step 5 — Open your site
At the top of the service page is your URL, something like **`https://liveflora.onrender.com`** (Render may add
random letters if the name is taken). Open it and log in with a demo account:

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@liveflora.com` | `Admin123!` |
| Customer | `jane@example.com` | `Customer123!` |
| Customer | `sam@example.com` | `Customer123!` |

**Test cards (simulated payment):** `4242 4242 4242 4242` succeeds · `4000 0000 0000 0002` is declined ·
expiry `12/30`, CVC `123`.

Quick check that the API works: open `https://<your-url>/api/health`. It should show `{"status":"ok"}`.

### Step 6 — Updating the site later
`autoDeploy: true` is set, so **every push to `main` redeploys automatically**. You can also click
**Manual Deploy → Deploy latest commit** in Render.

---

## Alternative: create the service manually (without the Blueprint)
If you prefer clicking through the normal form: **New + → Web Service → connect `liveflora`**, then set:

| Setting | Value |
| --- | --- |
| Language / Runtime | Node |
| Branch | `main` |
| Root Directory | *(leave empty)* |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |
| Instance Type | **Free** |
| Health Check Path (under *Advanced*) | `/api/health` |

Environment variables (**Environment** tab → **Add Environment Variable**):

| Key | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `22` |
| `DATABASE_URL` | `file:./prod.db` |
| `JWT_SECRET` | click **Generate** (or paste any long random string) |
| `RESET_DEMO_DATA_ON_START` | `false` |

Then click **Create Web Service**.

---

## Things to know about the free plan

- **It sleeps.** After about 15 minutes with no visitors, Render stops the service. The next visit wakes it up, which
  takes **30–60 seconds**, so the first page load is slow. Open the site a minute before you demo it.
- **Data resets.** On every wake-up, restart or deploy, the demo data is restored and anything visitors created is
  gone. Logged-in users may need to log in again.
- **Want to reset the demo by hand?** In Render go to **Manual Deploy → Restart service**.
- **Want data to persist?** Upgrade to a paid instance and attach a *Persistent Disk* mounted at e.g. `/var/data`,
  then set `DATABASE_URL=file:/var/data/liveflora.db`. Or switch Prisma to PostgreSQL (see the README) and use a
  hosted Postgres database.

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| Build fails with `vite: not found` | The build command must include `--include=dev`: `npm ci --include=dev && npm run build`. |
| Deploy fails with `JWT_SECRET must be set in production` | Add the `JWT_SECRET` environment variable (Generate) and redeploy. |
| Site shows "Cannot reach the server" | The service is still waking up. Wait a minute and refresh. Check the **Logs** tab. |
| `Start-up failed` in Logs | Read the error lines above it. Usually a wrong `DATABASE_URL`; it must start with `file:` for SQLite. |
| Repository not listed in Render | In Render: **Account Settings → GitHub → Configure** and grant access to the repository. |
| Health check failing | Open `/api/health` yourself. If the logs show the server started on a different port, make sure you did **not** set a `PORT` variable yourself. Render sets it automatically. |

## Test the production setup on your own PC (optional)
This runs the app exactly as Render does, on <http://localhost:4000>:

```powershell
npm ci
npm run build
$env:NODE_ENV="production"; $env:JWT_SECRET="local-test-secret"; npm start
```
(Command Prompt: `set NODE_ENV=production` and `set JWT_SECRET=local-test-secret`, then `npm start`.)
Close the terminal or press `Ctrl + C` to stop. Then remove the variables, or open a new terminal, before using
`npm run dev` again.

To run the whole Playwright suite against the production build: `npm run test:e2e:prod`.
