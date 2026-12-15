# Aarupadai Exports static app

This directory is the publish root for the standalone Checking Sheets and Packing app. It is a self-contained static site; JavaScript libraries are included in `vendor/` and loaded locally.

## Browser storage

Checking sheet data (`qc-shift-v1`), packing data (`pack-day-v1`), and the selected tab (`aa-tab`) are saved in the browser's local storage. They remain available after refreshes in the same browser and on the same site origin.

## Cloudflare Pages

Create a Pages project connected to this repository with these settings:

- **Root directory:** repository root (leave blank / `/`)
- **Build command:** none (leave blank)
- **Build output directory:** `site`
- **Deploy command:** none

Cloudflare Pages serves `index.html` at the site root. No framework preset, build step, environment variables, or Worker is required.
