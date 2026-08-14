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

Stores, Categories, Products and Variants CRUD is deferred to E2C. Detailed Order operations are deferred to E2E.
