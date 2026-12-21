# Aarupadai Exports

The website contains three work areas:

- `/stitching` — stitching department panel with job orders, delivery issue, and piece-issued vouchers.
- `/checking` — standalone checking sheet panel.
- `/packing` — standalone packing sheet panel.

The root route `/` redirects to `/checking`.

## Development

```sh
npm install
npm run dev
```

Build for deployment with:

```sh
npm run build
```

The standalone Checking and Packing HTML app is also in `site/` for Cloudflare Pages deployments configured to publish that directory.
