-- Aarupadai Exports | Cutting Module Initial Schema (Cloudflare D1 / SQLite)
-- Flow: Fabric Stock -> Cutting -> Stitching

PRAGMA foreign_keys = ON;

-- Tracks yearly auto-increment sequence for Job Order numbers (e.g. CUT-2026-0001)
CREATE TABLE IF NOT EXISTS job_order_sequences (
  year INTEGER PRIMARY KEY,
  last_seq INTEGER NOT NULL CHECK (last_seq >= 0)
);

-- Main Cutting Job Order record
CREATE TABLE IF NOT EXISTS cutting_job_orders (
  job_order_no TEXT PRIMARY KEY,
  pi_no TEXT NOT NULL CHECK (length(trim(pi_no)) > 0),
  order_date TEXT NOT NULL CHECK (
    length(order_date) = 10
    AND order_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
  ),
  completion_date TEXT NOT NULL CHECK (
    length(completion_date) = 10
    AND completion_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    AND completion_date >= order_date
  ),
  article_no TEXT NOT NULL CHECK (length(trim(article_no)) > 0),
  -- Single source of truth shared by Order -> Colour and Fabric -> Colour
  colour TEXT NOT NULL CHECK (length(trim(colour)) > 0),
  team_name TEXT NOT NULL CHECK (length(trim(team_name)) > 0),
  contact_no TEXT NOT NULL CHECK (
    length(contact_no) = 10
    AND contact_no NOT GLOB '*[^0-9]*'
  ),
  address TEXT NOT NULL DEFAULT '',
  fabric_quality TEXT NOT NULL CHECK (length(trim(fabric_quality)) > 0),
  fabric_width REAL CHECK (fabric_width IS NULL OR fabric_width > 0),
  end_condition TEXT NOT NULL DEFAULT '',
  pcs_rate REAL NOT NULL CHECK (pcs_rate > 0),
  total_pcs INTEGER NOT NULL CHECK (total_pcs > 0),
  total_amount REAL NOT NULL CHECK (total_amount > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed')),
  voucher_issued_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (
    (status = 'pending' AND voucher_issued_at IS NULL)
    OR (status = 'confirmed' AND voucher_issued_at IS NOT NULL)
  )
);

-- Cutting detail line items (currently 1 row per job in UI; normalized for multi-size expansion)
CREATE TABLE IF NOT EXISTS cutting_job_items (
  id TEXT PRIMARY KEY,
  job_order_no TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  cutting_size TEXT NOT NULL CHECK (length(trim(cutting_size)) > 0),
  size_tolerance TEXT NOT NULL DEFAULT '',
  pieces INTEGER NOT NULL CHECK (pieces > 0),
  FOREIGN KEY (job_order_no) REFERENCES cutting_job_orders(job_order_no) ON DELETE CASCADE
);

-- Immutable audit trail for ERP traceability
CREATE TABLE IF NOT EXISTS cutting_job_events (
  id TEXT PRIMARY KEY,
  job_order_no TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN ('CREATED', 'UPDATED', 'VOUCHER_ISSUED', 'VOUCHER_REOPENED')
  ),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (job_order_no) REFERENCES cutting_job_orders(job_order_no) ON DELETE CASCADE
);

-- Indexes for Overview summary, Search filters, and Sorting
CREATE INDEX IF NOT EXISTS idx_cutting_orders_order_date
  ON cutting_job_orders(order_date);

CREATE INDEX IF NOT EXISTS idx_cutting_orders_status
  ON cutting_job_orders(status);

CREATE INDEX IF NOT EXISTS idx_cutting_orders_pi_no
  ON cutting_job_orders(pi_no);

CREATE INDEX IF NOT EXISTS idx_cutting_orders_article_no
  ON cutting_job_orders(article_no);

CREATE INDEX IF NOT EXISTS idx_cutting_orders_colour
  ON cutting_job_orders(colour);

CREATE INDEX IF NOT EXISTS idx_cutting_orders_updated_at
  ON cutting_job_orders(updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_cutting_items_job_order_no
  ON cutting_job_items(job_order_no, sort_order);

CREATE INDEX IF NOT EXISTS idx_cutting_events_job_order_no
  ON cutting_job_events(job_order_no, created_at DESC);

-- Initial sample records matching cutting_page/backend/seeds/sample.sql (safe to re-run)
INSERT OR IGNORE INTO job_order_sequences (year, last_seq) VALUES (2026, 2);

INSERT OR IGNORE INTO cutting_job_orders (
  job_order_no, pi_no, order_date, completion_date, article_no, colour,
  team_name, contact_no, address, fabric_quality, fabric_width, end_condition,
  pcs_rate, total_pcs, total_amount, status, voucher_issued_at, created_at, updated_at
) VALUES
(
  'CUT-2026-0001', 'PI-2026-1001', '2026-12-25', '2026-12-29', 'ART-2045', 'Navy Blue',
  'Murugan Cutting Unit', '9876543210', '14 Sengunthapuram Main Rd, Karur', '20s Cotton Twill, 180 GSM', 60, 'Clean selvedge',
  12.5, 250, 3125, 'pending', NULL, '2026-12-25T04:00:00.000Z', '2026-12-25T04:00:00.000Z'
),
(
  'CUT-2026-0002', 'PI-2026-1002', '2026-12-24', '2026-12-28', 'ART-501', 'Natural White',
  'Sri Velan Cutters', '9443123456', '28 Gandhi Nagar, Karur', '30s Poplin, 140 GSM', 58, 'Minor crease last 0.5m',
  15, 180, 2700, 'confirmed', '2026-12-24T11:30:00.000Z', '2026-12-24T06:00:00.000Z', '2026-12-24T11:30:00.000Z'
);

INSERT OR IGNORE INTO cutting_job_items (id, job_order_no, sort_order, cutting_size, size_tolerance, pieces) VALUES
('seed-item-0001', 'CUT-2026-0001', 0, '40 x 60 cm', '±0.5 cm', 250),
('seed-item-0002', 'CUT-2026-0002', 0, '45 x 70 cm', '±0.5 inch', 180);

INSERT OR IGNORE INTO cutting_job_events (id, job_order_no, event_type, note, created_at) VALUES
('seed-evt-0001', 'CUT-2026-0001', 'CREATED', 'Seeded cutting job order', '2026-12-25T04:00:00.000Z'),
('seed-evt-0002', 'CUT-2026-0002', 'CREATED', 'Seeded cutting job order', '2026-12-24T06:00:00.000Z'),
('seed-evt-0003', 'CUT-2026-0002', 'VOUCHER_ISSUED', 'Seeded voucher confirmation', '2026-12-24T11:30:00.000Z');
