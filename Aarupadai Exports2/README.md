# Aarupadai Exports

The website contains five work areas:

| Route | Purpose |
| --- | --- |
| `/` | Redirects to `/checking` |
| `/cutting` | Cutting overview & today's jobs backed by Cloudflare D1 |
| `/cutting/create` | Create or edit cutting job order (`?edit=`) |
| `/cutting/jobs` | Search, filter, inspect & manage saved cutting jobs (`?jobOrder=`) |
| `/cutting/voucher` | Confirm & print cutting issued vouchers (`?jobOrder=`) |
| `/checking` | Standalone checking sheet panel |
| `/packing` | Standalone packing sheet panel |
| `/articles` | Articles, requirements, and stock management backed by Cloudflare D1 (`/article` redirects here) |
| `/stitching` | Stitching overview & job orders table |
| `/stitching/job-order` | Create stitching job order |
| `/stitching/issued` | Stitching issued list (`/stitching/job-order-issue-status` redirects here) |
| `/stitching/received` | Stitching received list & delivery entry (`?jobOrder=`) |
| `/stitching/voucher` | Piece-issued voucher (`?jobOrder=`, `/stitching/stitching` redirects here) |

## Project Structure

```text
frontend/            # ALL frontend code (`@frontend/*`)
├── api/             # Typed fetch clients (client.ts, articles.api.ts, stitching.api.ts)
├── components/      # Shared UI components (common/, layout/, ui/)
├── features/        # Domain UI modules (articles/, stitching/)
├── lib/             # Frontend utilities (format.ts, utils.ts, lovable-error-reporting.ts)
└── styles.css       # Tailwind v4 & CSS theme tokens

backend/             # ALL backend code & D1 database (`@backend/*`)
├── index.ts         # API dispatcher (handleBackendApi)
├── db/              # D1 binding, repositories & SQL migrations/
├── routes/          # HTTP handlers & validation (articles.api.ts, stitching.api.ts)
└── utils/           # HTTP & server error helpers (http.ts, error-capture.ts, error-page.ts)

shared/              # Shared FE + BE contracts (`@shared/*`)
├── api.ts           # API_PATHS & response types
├── articles.ts      # Article types & table schemas
└── stitching.ts     # StitchingJobOrder, field mappings & amount helper

src/                 # Minimal TanStack Start framework entrypoints only
├── routes/          # File-based route definitions
├── router.tsx       # Router factory
├── routeTree.gen.ts # Auto-generated route tree
├── server.ts        # Worker entrypoint → ../backend
└── start.ts         # TanStack Start middleware

tests/               # Vitest unit & routing tests
public/aarupadai/    # Embedded standalone HTML workflows & vendored PDF libs
scripts/             # dev-worker.mjs
site/                # Separate static Cloudflare Pages publish root
```

## Backend API Routes

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health & D1 connectivity check |
| `GET` | `/api/cutting/summary` | Cutting overview totals & today's jobs (`?date=YYYY-MM-DD`) |
| `GET` | `/api/cutting/next-job-no` | Preview next cutting job order number (`?year=YYYY`) |
| `GET` | `/api/cutting/jobs/facets` | Autocomplete facet values for cutting search filters |
| `GET/POST` | `/api/cutting/jobs` | List/search or create cutting job order |
| `GET/PUT/DELETE` | `/api/cutting/jobs/:jobOrderNo` | Read, update, or delete single cutting job order |
| `POST` | `/api/cutting/jobs/:jobOrderNo/issue` | Confirm & issue cutting voucher |
| `POST` | `/api/cutting/jobs/:jobOrderNo/unissue` | Reopen confirmed cutting voucher to pending |
| `GET` | `/api/cutting/jobs/:jobOrderNo/voucher` | Printable voucher payload & stitching handoff URL |
| `GET` | `/api/articles` | List all articles, requirements & stock |
| `GET/POST` | `/api/articles/:table` | List or create row (`articles`, `requirements`, `stock`) |
| `GET/PUT/DELETE` | `/api/articles/:table/:id` | Read, update, or delete single row |
| `GET/POST` | `/api/stitching/job-orders` | List or create job orders |
| `GET/PUT/DELETE` | `/api/stitching/job-orders/:id` | Read, update, or delete single job order |
| `GET/POST` | `/api/stitching/:kind` | List or save records (`vouchers`, `received`) |
| `GET/POST/DELETE` | `/api/stitching/:kind/:id` | Read, save, or delete record (deleting voucher resets status) |
| `GET/PUT/POST/DELETE` | `/api/checking/shift` | Read, save, or clear active checking shift |
| `GET` | `/api/checking/shifts` | List saved checking shift snapshots |
| `GET/PUT/POST/DELETE` | `/api/packing/day` | Read, save, or clear active packing day |
| `GET` | `/api/packing/days` | List saved packing day snapshots |

## Development

```sh
npm install
npm run dev
```

By default, `npm run dev` builds the app and serves it with local persisted Cloudflare D1 (`.wrangler/state`). Set `WRANGLER_REMOTE=true` to use the remote D1 binding instead.

Apply migrations to the local D1 database once (reads from `backend/db/migrations`):

```sh
npx wrangler d1 migrations apply STITCHING_JOB_ORDERS_DB --local --config wrangler.toml
```

Build and test:

```sh
npm run build
npm test
```
