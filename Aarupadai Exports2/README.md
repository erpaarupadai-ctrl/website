# Aarupadai Export — AI-Powered Textile ERP & Invoice Gatekeeper

Built for **Aarupadai Export (Karur, Tamil Nadu, India)** using **TanStack Start + TypeScript + Tailwind CSS v4 + shadcn/ui + Recharts**.

---

## 1. Setup & Placeholders

```sh
npm install --legacy-peer-deps
npm run dev
```

### Font & Credential Placeholders
- **Coolvetica Font**: Place your licensed `coolvetica.woff2` and `coolvetica.ttf` files in `public/fonts/` (registered via `@font-face` in [src/styles.css](file:///d:/AAA_Projects/Aarupadai%20Exports2/src/styles.css) with `Noto Sans Tamil` and `system-ui` fallbacks).
- **Google OAuth & Lovable Cloud**: Configure Google OAuth credentials in Lovable Cloud Auth Settings and set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in Lovable Project Settings. See [docs/LOVABLE_CLOUD_SPEC.md](file:///d:/AAA_Projects/Aarupadai%20Exports2/docs/LOVABLE_CLOUD_SPEC.md) for the complete PostgreSQL schema, `has_role()` RLS policies, triggers, views, and Edge Function contracts (`extract-bill`, `verify-bill`, `aging-alerts`).
- **Demo Mode**: When Lovable Cloud env variables are not set, the app runs seamlessly against an interactive, persistent local store pre-seeded with realistic Karur textile data and all 5 role accounts on `/login`.

---

## 2. Role Access Matrix

| Role | Access |
| --- | --- |
| **Owner** | Full access: PO approval/reject, Override decisions, Tolerance/Gate settings, Payment Release, Audit Log, Data Tools |
| **Admin** | Master Data, User & Role assignment, Denied Bills root-cause fix & re-verify, Override requests, Reports (cannot approve POs, override alone, or release payments) |
| **Store** | Create PO drafts/submit, Camera Receive Bill (zero-typing), Dispatch fabric to vendors, view own bills |
| **QC** | Floor QC Inspection Queue & Grading, read-only access to Bills & Fabric Tracker |
| **Accounts** | Read-only access to Bills, Fabric Tracker, Payments (view-only gate & history), and Reports |

---

## 3. Four Automated Verification Checks

Every photographed bill runs through four deterministic server-side checks:
1. **PO & Authorization Check**: PO exists, status is `approved`, vendor & rate match, and duplicate invoices/image hashes are blocked.
2. **Math & Handwritten Tally Check**: Line-item meters equal stated printed total AND handwritten total (decimal-safe paise/cm arithmetic), `rate × qty + GST = total`, and low-confidence fields (< 75%) warn.
3. **Tolerance Check**: Compares received meters against PO balance or dispatched processor meters using `item > vendor > global` tolerance rules (default 1% or 30 m).
4. **Location / Transit Check**: Confirms lot is recorded in the fabric ledger at the sending processor before godown receipt.

**Strict Deny-Only Gate**: Failed bills render a full-screen red alert with only **Retake Photo** and **Report to Admin** (no Accept button exists in the DOM or server).

---

## 4. End-to-End Test Checklist

1. **Login & Roles (`/login`)**: Sign in as Store (`Muthu Vel`), or sign up a new user (first user becomes Owner; subsequent users hit `/pending`).
2. **Create PO (`/purchase-orders`)**: Create a Processing PO for `Ramson Dyeing & Processing` -> verify Duplicate Active PO Alert if created twice for the same Vendor + PI + Article + Item.
3. **Owner Approval (`/purchase-orders`)**: Switch to Owner (`Senthil Kumar`) -> approve the pending PO.
4. **Dispatch to Vendor (`/fabric-tracker`)**: Dispatch meters to a processor with number steppers -> verify Delivery Challan QR modal.
5. **Photo Bill & Gate (`/receive`)**: Capture/upload a bill photo -> test `Clean Match` (4 green checks -> `Accept & Generate Sticker` -> print/download `AE-B-XXXXXX` QR sticker) and `Shortage Fail` (red `BILL DENIED` modal with zero Accept button).
6. **Admin Fix & Owner Override (`/bills/$billId`, `/admin`)**: Fix root cause or request Owner override -> Owner approves with mandatory comment.
7. **QR Verification (`/verify/AE-B-000101`, `/scan`)**: Verify anonymous view hides prices while staff view shows full bill details.
8. **Floor QC (`/qc`)**: Inspect accepted lot -> verify A + B + Reject meters must equal received meters -> Approve or Reject (creates shortage claim).
9. **3-Stage Payment Gate (`/payments`)**: Confirm locked bills cannot be selected -> open vendor with pending fabric -> review Pending Fabric Pop-up, tick acknowledgement, optionally withhold amount, and Release Payment -> print Payment Advice PDF.
# Static app deployment

The standalone Checking Sheets and Packing app lives in `site/`. Deploy it with Cloudflare Pages using the repository root as the project root, no build command, and `site` as the output directory. There is no framework, build step, or runtime requirement for this app.

See [site/README.md](site/README.md) for the exact Cloudflare Pages setup.
