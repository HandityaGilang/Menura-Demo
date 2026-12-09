# MENURA development progress

## Roadmap

1. Establish the brand, assets, design tokens, and mobile shell.
2. Build the public catalog, three menu templates, and cart.
3. Add persistent tenant data, authentication, and owner controls.
4. Connect table QR codes, order submission, and customer tracking.
5. Add kitchen operations, live updates, and daily sales reporting.
6. Add platform administration, subscription permissions, and audit visibility.
7. Validate responsive layouts, persistence, security controls, and deployment.

## Status

- The workspace started empty. MENURA now has an original visual identity, local photo assets, a mobile shell, and three public menu templates.
- PostgreSQL migrations and the seed create three independent demo businesses with owner and kitchen accounts, menus, table codes, and sample completed orders.
- Customers can open a table QR, customize items, submit an order, and track status changes. The server validates tenant, table, features, availability, and pricing before writing an order.
- Owner tools cover the catalog, product availability, promotions, image uploads, branding, staff, QR stands, the live queue, daily order history, and CSV sales reports.
- The kitchen can update availability and move orders through the status workflow. The platform admin can create businesses and owner accounts, assign plans and templates, toggle features, control activation, and inspect the audit trail.
- Docker Compose, standalone Docker packaging, and Cloudflare Tunnel setup are documented. The Windows development workflow uses a local PostgreSQL process.

## Verification

- The production build and TypeScript checks passed. The npm package audit reported zero known vulnerabilities.
- Browser verification passed at 320, 390, 480, and 1280 pixels. The three catalog templates were rendered and visually inspected.
- The local production test passed checkout with variants, toppings and notes, concurrent order deduplication, cancellation, kitchen transitions through completion, live customer tracking, and Jakarta reporting with CSV export.
- The test also passed QR rotation, cross-tenant and cross-role access checks, feature gating, AVIF upload and persistent serving, account and business deactivation, and the production PWA offline fallback.
- The production server and local PostgreSQL demo are running on this workstation. Docker is unavailable on this host. Docker and Cloudflare Tunnel deployment are documented and remain unverified here.

## Brand and demo preview refresh

- Replaced the MENURA logo with a forest-green cutlery monogram and a custom vector wordmark. Rebuilt the favicon, splash screen, PWA icons, and QR stand branding.
- Added five local category illustrations in each of the three menu themes. Theme-specific artwork is used by the existing category controls.
- Added a scrollable phone frame on desktop and a compact demo chooser on mobile. The six scenarios route to the real catalogs, table ordering, order tracking, and sign-in flows.
- The production build and browser suite passed. Verification covered centered desktop framing, scrolling and sheet alignment, the frameless 320–480 px mobile layouts, theme-specific icons, demo table routing, prefilled staff sign-in, sample order tracking, and the existing ordering and PWA workflows.

## Demo payment methods

- Added QRIS, Virtual Account, and e-wallet simulations alongside cashier payment in the seeded demo stores. The simulated confirmation is persisted separately from order status and audited.
- The kitchen receives digital demo orders only after confirmation. Unconfirmed orders remain accessible through customer tracking. Existing orders are migrated with cashier payment as the default.
- PostgreSQL migration, TypeScript, the production build, and the browser suite passed. Tests covered all three methods, confirmation persistence and retry behavior, payment-to-kitchen gating, and the cashier flow.

## Immediate theme selection

- The demo business and theme selector now navigates directly to the selected theme. It keeps catalog mode when already browsing a catalog and otherwise opens the demo table. On mobile, the chooser closes to reveal the new theme.
- Browser verification checks direct navigation from the desktop selector and the mobile drawer without clicking a scenario.

## Vercel deployment diagnostics

- The public deployment returned HTTP 500 at the catalog and HTTP 503 on its database connectivity check. The sign-in page still loaded.
- Added a Vercel build preflight, Production migrations, opt-in demo seeding, and a public health check that distinguishes missing configuration, connection failure, and an unavailable schema without exposing credentials.
- The preflight rejected missing and loopback database URLs, and successfully migrated and seeded a fresh local PostgreSQL database. The deployed project still needs its hosted PostgreSQL environment variables and a redeploy.

## Database-free Vercel demo

- Vercel uses browser demo mode when neither PostgreSQL URL is set. Set `MENURA_BROWSER_DEMO=true` to enable it explicitly.
- Public demo pages render the bundled catalogs. Checkout, payment confirmation, and order status simulation use browser storage. The PostgreSQL-backed staff, owner, admin, and live kitchen flows remain available when the database is configured.
- The Vercel build command now skips database setup in browser demo mode. Added a browser check that runs against an unreachable database and verifies that the customer flow never makes an API request.
- The Vercel production build and browser-only checkout check passed locally, including QR rendering and status persistence after refresh. The PostgreSQL-backed browser suite also passed.

