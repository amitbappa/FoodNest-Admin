# FoodNest Admin

Internal operations console foundation for FoodNest. This is not a customer ordering or marketing application.

## Requirements and local setup

- Node.js 22 or newer
- npm
- Order Backend running locally with an ADMIN provisioned through the backend's one-shot operational bootstrap

Copy `.env.example` to an ignored `.env.local` only if the backend is not at `http://localhost:8080`. Then run:

```text
npm install
npm run dev
```

Vite proxies `/api` to the local backend, keeping browser requests same-origin and avoiding wildcard CORS.

## Authentication boundary

The console never receives or persists the raw authentication JWT. Login creates a bounded backend cookie that is HttpOnly, Secure in hosted environments, SameSite Strict, and scoped to `/api/admin`. The frontend fetches a separate CSRF token and sends it on state-changing requests. Startup restores state through `GET /api/admin/session/me`; logout clears the cookie and frontend state. The first ADMIN can only be created through the backend's non-web bootstrap—there is intentionally no registration or bootstrap UI.

Production should serve the frontend and `/api` through one approved HTTPS origin or reverse-proxy boundary. If a split origin is later unavoidable, configure only an exact trusted origin and retain credentialed CSRF protection; never use wildcard CORS.

## Commands

- `npm run dev` — local Vite server
- `npm test` — focused UI/auth tests
- `npm run lint` — static checks
- `npm run build` — TypeScript and production bundle

## Catalog operations

The authenticated catalog workspace provides bounded, server-paginated management for:

- Stores, including type/channel visibility, fees, active state, and accepting-orders state
- Store-scoped Categories, display ordering, and deactivation
- Products, including type, default price, inventory, active/available state, and low-stock filtering
- Product Variants, including SKU, sell quantity/unit, INR price, stock, default selection, active/available state, and deactivation

Images remain URL-based. Forms accept HTTPS or root-relative image paths and render previews without raw HTML. Deactivation is used instead of destructive catalog deletion. All writes continue through the centralized cookie/CSRF API client and are authorized by the backend's `ADMIN` role.

For a clean environment, provision the first ADMIN through the backend bootstrap, then create Stores before their Categories and Products. Product creation also establishes the backend-defined default variant; additional variants are managed from the Products page. Food and Market-family types are sent exactly as the backend enums define them.

Detailed Order operations are deferred to E2E. Image upload/storage, product add-ons, store schedules, bulk import, COD, and payment work are outside E2C.
