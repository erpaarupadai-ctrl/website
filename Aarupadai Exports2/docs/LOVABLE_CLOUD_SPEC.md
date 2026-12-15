# Aarupadai Export — Lovable Cloud Schema & Edge Function Specification

> **Note per `AGENTS.md`**: Database migrations (`supabase/migrations/`), auth provider secrets, and Lovable AI Gateway keys are managed inside the **Lovable Editor / Lovable Cloud**. This specification documents the exact PostgreSQL schema, `has_role()` RLS policies, database triggers, views, storage buckets, and Edge Functions that correspond 1-to-1 with the TypeScript types and client/server adapters in `src/lib/`.

---

## 1. Environment Variables & Placeholders

Configure these in **Lovable Cloud / Project Settings** (never commit secret values to Git):

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Client / Vite env | Lovable Cloud / Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Client / Vite env | Public anon key |
| `LOVABLE_API_KEY` | Edge Functions Secrets | Lovable AI Gateway key (never exposed to browser) |
| Google OAuth Client ID & Secret | Lovable Cloud Auth -> Google | Google Sign-In credentials (placeholder until configured) |

---

## 2. Enums & Security-Definer Role Check

```sql
CREATE TYPE public.app_role AS ENUM ('owner', 'admin', 'store', 'qc', 'accounts');
CREATE TYPE public.vendor_type AS ENUM ('yarn_supplier', 'weaver', 'processor', 'printer', 'stitcher', 'trim_supplier', 'packaging_supplier', 'other');
CREATE TYPE public.location_type AS ENUM ('supplier_premises', 'processor', 'godown', 'unit');
CREATE TYPE public.item_category AS ENUM ('yarn', 'fabric', 'polybag', 'carton', 'trim', 'other');
CREATE TYPE public.unit_type AS ENUM ('m', 'kg', 'pcs');
CREATE TYPE public.tolerance_scope AS ENUM ('global', 'vendor', 'item');
CREATE TYPE public.po_type AS ENUM ('fabric_yarn', 'processing', 'other');
CREATE TYPE public.po_status AS ENUM ('draft', 'pending_approval', 'approved', 'rejected', 'cancelled', 'closed');
CREATE TYPE public.bill_status AS ENUM ('uploaded', 'extracted', 'verified_pass', 'verified_fail', 'accepted', 'denied', 'override_requested', 'override_approved');
CREATE TYPE public.check_result AS ENUM ('pass', 'fail', 'warn');
CREATE TYPE public.fabric_stage AS ENUM ('yarn', 'weaving', 'processing', 'printing', 'stitching', 'godown');
CREATE TYPE public.movement_type AS ENUM ('dispatch', 'receive', 'return', 'rejection', 'shortage_adjustment');
CREATE TYPE public.movement_status AS ENUM ('in_transit', 'received', 'disputed');
CREATE TYPE public.qc_status AS ENUM ('pending', 'in_progress', 'approved', 'rejected', 'partial');
CREATE TYPE public.payment_status AS ENUM ('draft', 'locked', 'ready', 'released', 'cancelled');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  avatar_url text,
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  assigned_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

-- Trigger: first user becomes owner; subsequent users start with no role (/pending)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_count integer;
BEGIN
  INSERT INTO public.profiles (id, full_name, email, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url'
  );

  SELECT count(*) INTO user_count FROM public.user_roles;
  IF user_count = 0 THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'owner');
  END IF;
  RETURN NEW;
END;
$$;
```

---

## 3. Core Tables & Enforcement Triggers

1. **Audit Log (`audit_log`)**:
   - Columns: `id, user_id, action, entity_type, entity_id, details jsonb, created_at`.
   - RLS: SELECT for `owner`/`admin`; INSERT for authenticated users; **no UPDATE or DELETE policies** (immutable).
2. **Master Data**: `vendors`, `locations`, `fabric_grades`, `items`, `pis`, `articles`, `tolerance_settings`.
   - RLS: SELECT for all active authenticated staff; INSERT/UPDATE for `owner`/`admin` only.
3. **Purchase Orders**: `purchase_orders`, `po_items`.
   - Server-side duplicate blocking: partial unique constraint/trigger preventing two non-cancelled/non-rejected POs sharing `(vendor_id, pi_id, article_id, item_id)`.
   - Only `owner` can transition `pending_approval -> approved | rejected`.
4. **Bills & Verification**: `bills`, `bill_lines`, `bill_images`, `bill_checks`, `bill_corrections`.
   - Trigger `enforce_bill_acceptance`: blocks transitioning `bills.status` to `'accepted'` unless the latest run in `bill_checks` has zero `'fail'` results (or an `override_approved` exists signed by `'owner'`).
5. **Fabric Tracker**: `fabric_lots`, `fabric_movements`, `shortages`.
   - View `vendor_balances`: aggregates `meters sent`, `meters received`, `meters rejected`, `meters pending`, `oldest_pending_date`, and `age_days` per `(vendor_id, lot_id, grade)`.
6. **QC**: `qc_inspections`.
   - Constraint: `graded_meters_a + graded_meters_b + graded_meters_reject = received_meters`.
   - Only `qc` or `owner` can insert/update; locked after `approved` unless `owner` overrides.
7. **Payments**: `payment_requests`, `payment_items`.
   - View `payable_bills`: `payable = (transit_status = 'cleared' AND acceptance_status IN ('accepted', 'override_approved') AND qc_status = 'approved')`.
   - Server RPC `release_payment`: re-checks `payable_bills` for every bill, enforces `owner` role, creates payment record, marks bills paid, and writes `audit_log`.
8. **Notifications & Settings**: `notifications`, `system_settings`, `company_profile`.

---

## 4. Private Storage Bucket & Edge Functions

- **Bucket `bill-images`**: private bucket (`public = false`). Signed URLs generated server-side for authenticated staff (`owner`, `admin`, `store`, `qc`, `accounts`).
- **Edge Function `extract-bill`**:
  - Validates caller JWT + role (`store`, `admin`, `owner`).
  - Calls `https://ai.gateway.lovable.dev/v1/chat/completions` with `LOVABLE_API_KEY` (Gemini vision model) using JSON Schema function/tool calling.
  - Instructs model to extract printed & handwritten English/Tamil fields strictly without guessing; returns `null` with low confidence for illegible fields.
  - Runs fuzzy matching (GSTIN exact -> normalized name similarity) against `vendors` and `purchase_orders`, then automatically invokes `verify-bill`.
- **Edge Function `verify-bill`**:
  - Runs the 4 server-side checks (`po_authorization`, `math_tally`, `tolerance`, `location_transit`), versions `bill_checks`, updates `bills.status` (`verified_pass` / `verified_fail`).
- **Scheduled Edge Function `aging-alerts`**:
  - Daily cron checking `vendor_balances` for lots pending 10, 30, and 40+ days and inserting `notifications`.
