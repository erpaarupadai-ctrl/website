CREATE TABLE IF NOT EXISTS stitching_job_orders (
  job_order_number TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  unit_name TEXT NOT NULL,
  gst TEXT NOT NULL DEFAULT '',
  pan TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL,
  phone TEXT NOT NULL,
  referred_person_name TEXT NOT NULL DEFAULT '',
  pi_number TEXT NOT NULL DEFAULT '',
  purchase_order_number TEXT NOT NULL DEFAULT '',
  article_number TEXT NOT NULL,
  article_name TEXT NOT NULL DEFAULT '',
  size TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  quantity_unit TEXT NOT NULL CHECK (quantity_unit IN ('pieces', 'meters')),
  item_count REAL NOT NULL CHECK (item_count >= 0),
  weight_kg REAL NOT NULL DEFAULT 0,
  rate_per_piece REAL NOT NULL DEFAULT 0,
  gst_percent REAL NOT NULL DEFAULT 5,
  cutting TEXT NOT NULL DEFAULT 'with_cutting',
  thread TEXT NOT NULL DEFAULT 'stitching_side',
  bill TEXT NOT NULL DEFAULT 'without_gst',
  transportation TEXT NOT NULL DEFAULT 'company_both_sides',
  completion_date TEXT NOT NULL DEFAULT '',
  payment_condition TEXT NOT NULL DEFAULT '',
  comments TEXT NOT NULL DEFAULT '',
  issue_status TEXT NOT NULL DEFAULT 'not_issued' CHECK (issue_status IN ('not_issued', 'issued')),
  issued_at TEXT,
  voucher_number TEXT
);
CREATE INDEX IF NOT EXISTS idx_stitching_job_orders_po ON stitching_job_orders(purchase_order_number);
CREATE INDEX IF NOT EXISTS idx_stitching_job_orders_article_color ON stitching_job_orders(article_number, color);
CREATE INDEX IF NOT EXISTS idx_stitching_job_orders_issue_status ON stitching_job_orders(issue_status);
