# MENURA

MENURA is a mobile-width digital menu and table ordering application for Indonesian businesses. It uses Next.js, TypeScript, Tailwind CSS, Prisma, and PostgreSQL. Staff and customers receive order updates through Server-Sent Events. The application displays Indonesian copy, whole-rupiah prices, and Asia/Jakarta dates.

## Local development

Use Node.js 22 or 24 and npm. Copy `.env.example` to `.env`, and set `DEMO_MODE=true` for the seeded experience.

```sh
npm ci
npm run db:local
```

Keep the PostgreSQL process running. In a second terminal:

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Open [localhost:3000](http://localhost:3000) using the same origin as `APP_ORIGIN`. The embedded development server is real PostgreSQL and stores its files in `.menura/postgres`. You can use any PostgreSQL server by changing `DATABASE_URL`. Uploaded photos are re-encoded as WebP and persisted in `UPLOAD_DIR`.

## Demo

| Business | Template | Public menu |
| --- | --- | --- |
| Kedai Senja, Jakarta | Modern Editorial | `/menu/kedai-senja` |
| Komorebi, Bandung | Japanese Minimal | `/menu/komorebi` |
| Kantin Ceria, Yogyakarta | Bold & Playful | `/menu/kantin-ceria` |

The root page offers a Kedai Senja demo table in demo mode. Public catalog URLs allow browsing. Owners can open or download table-specific QR stands from **Meja & QR**. The browser-only cart is scoped to the business and table. Customer order references appear under **Pesanan** on the device that placed them. Each demo business has a clearly identified sample completed order in its history.

The desktop preview has a scrollable phone frame and a scenario panel. On an actual phone, open **Skenario demo** above the app header. Choose a business to try its catalog, order at demo table 07, or track your most recent order for that business. The tracking scenario opens the seeded sample if the browser has no prior order. Under **Pengelola**, select a role to prefill its demo sign-in form and press **Masuk** to authenticate. Open the kitchen in a separate tab to observe new orders during a customer demo.

Changing **Kedai & tema** opens the selected theme immediately. The chooser preserves catalog-only mode when browsing a catalog. From other screens, it opens the selected store's demo table.

The seeded demo businesses offer **Bayar di kasir**, **QRIS**, **Virtual Account**, and **E-wallet** at checkout. Digital options display clearly labeled examples and use a simulation button. The server records a simulated confirmation separately from the order status, then releases the paid demo order to the kitchen. Real transfers, external payment apps, and payment credentials are outside this flow.

Sign in at `/masuk`. All seeded accounts use `MenuraDemo!27`. The login screen has shortcuts for the first three accounts.

| Email | Role |
| --- | --- |
| `owner@menura.test` | Kedai Senja owner |
| `dapur@menura.test` | Kedai Senja kitchen |
| `admin@menura.test` | Platform administrator |
| `komorebi@menura.test` | Komorebi owner |
| `dapur-komorebi@menura.test` | Komorebi kitchen |
| `kantin-ceria@menura.test` | Kantin Ceria owner |
| `dapur-kantin-ceria@menura.test` | Kantin Ceria kitchen |

## Verification

```sh
npm run typecheck
npm run build
npm run test:local
```

The local verification script requires the seeded database and running server. It uses installed Chrome by default. Set `BROWSER_CHANNEL` if needed, or set it to `chromium` after running `npx playwright install chromium`. Screenshots go to the ignored `test-results/` directory.

Run `npm start` after building to serve the production build locally. Start it on a free port with the matching `APP_ORIGIN`. Set `VERIFY_PWA=true` when running the verification script against this build to check its offline page. Docker enables Next.js standalone packaging in its build stage.

## Deployment

### Vercel

For a presentation without PostgreSQL, set `MENURA_BROWSER_DEMO=true` in Vercel and redeploy. Vercel also chooses this mode automatically when both PostgreSQL URLs are absent. The public catalogs use bundled data. Checkout, payment simulation, and tracking run in the visitor’s browser. The management roles and shared kitchen queue require the PostgreSQL deployment.

For a database-backed deployment, use the configuration below.

Connect a hosted PostgreSQL database to the project and set the following variables for the deployment environment. Keep the connection URLs in Vercel Environment Variables.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Direct PostgreSQL connection URL from the database provider, used by Prisma Migrate. |
| `DATABASE_URL_POOLED` | Optional pooled PostgreSQL URL for the app. It must target the same database. |
| `APP_ORIGIN` | Exact public HTTPS URL of the deployment, without a trailing slash. |
| `DEMO_MODE` | `true` for a dedicated demo database or `false` for an operational database. |
| `MENURA_SEED_DEMO` | Set to `true` with `DEMO_MODE=true` to populate an isolated demo database during a Production deployment. Its demo credentials are public. |

The repository sets the Vercel build command. It validates the database configuration, generates Prisma Client, applies migrations for Production, and checks that the application can read the resulting schema before Next.js builds. Preview builds check the schema without writing migrations or demo data. Apply migrations separately to Preview databases before deploying to them.

After updating variables, redeploy. Open `/api/health` on the deployed domain. It returns `{"status":"ok"}` when the connection and required schema are available. A `503` includes a reason for missing configuration, a failed connection, or an unreadable schema. For page errors, match the reference code to the Vercel Runtime Logs. See [Prisma on Vercel](https://www.prisma.io/docs/orm/v7/prisma-client/deployment/serverless/deploy-to-vercel) and [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables).

Bundled catalog images work on Vercel. Persistent owner uploads currently require the Docker deployment with a writable volume.

### Docker and Cloudflare Tunnel

Set `POSTGRES_PASSWORD` to a strong URL-safe secret and `APP_ORIGIN` to the exact public HTTPS origin before launching Compose. The services apply migrations, persist PostgreSQL and images in separate volumes, and bind the web app to loopback.

```sh
docker compose up --build -d
docker compose run --rm -e ADMIN_EMAIL -e ADMIN_PASSWORD migrate npm run db:seed
```

Set the seed variables in the invoking shell. The seed command creates the initial administrator without demo data when `DEMO_MODE` is disabled. The password must have at least 14 characters. Existing accounts are preserved when the seed is rerun. Manage businesses, owner accounts, plan assignments and feature flags from that account. Plans are assigned manually by the platform administrator. Cashier settlement is recorded by completing an order.

For Cloudflare Tunnel, run `cloudflared` on the host and map the public hostname to `http://127.0.0.1:3000`. If both services share a container network, the service URL can be `http://web:3000`. Enable `TRUST_CLOUDFLARE=true` when Cloudflare is the trusted ingress and clients cannot set the IP header directly. Keep streaming and private routes out of edge caching and set the public HTTPS value in `APP_ORIGIN` before printing QRs. See the [Cloudflare Tunnel setup guide](https://developers.cloudflare.com/tunnel/get-started/). The `/api/health` endpoint checks the database connection.

Back up both the PostgreSQL and uploads volumes. The service worker caches bundled static assets and provides an offline screen. Ordering, authentication, and live state require a connection. Service worker registration is enabled in production builds.

## Data and platform behavior

- Authenticated writes require the configured origin and server-checked role. Sessions use opaque, hashed tokens and HTTP-only cookies. Passwords use salted scrypt hashes. Tenant filters restrict management reads and mutations. Composite table and category references preserve tenant boundaries in PostgreSQL.
- A table QR grants ordering access for its configured business and table. The owner can disable or rotate it if the stand or link is shared. The platform cannot determine a guest's physical location from possession of a QR link.
- Each order is validated against server-side prices, variants, toppings, availability and feature flags. The table, tenant, and idempotency key are unique in the database. A receipt is accessible via its separate unguessable tracking URL.
- The live stream samples committed changes every 2.5 seconds and reconnects automatically. Queue views include all open orders. Daily history uses order creation time in Jakarta. Sales reports count completed transactions on their completion date, including orders placed before midnight.
- WhatsApp ordering opens a prepared message for the guest to review and send. Orders sent through WhatsApp are handled by the merchant in WhatsApp.
- Source asset details and fonts are documented in [public/assets/README.md](public/assets/README.md). Development status is tracked in [PROGRESS.md](PROGRESS.md).

