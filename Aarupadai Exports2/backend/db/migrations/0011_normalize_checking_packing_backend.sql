-- Normalized schema for Checking, Packing, and Department Export History
-- Preserves existing checking_shifts, packing_days, and department_exports tables
-- while enabling indexed SQL queries, cross-page analytics, and PI/Article handoff.

-- CHECKING (normalized active/archived shifts)
CREATE TABLE IF NOT EXISTS checking_shift_meta (
  id TEXT PRIMARY KEY,
  contractor_name TEXT NOT NULL CHECK (length(trim(contractor_name)) > 0),
  team_lead TEXT NOT NULL DEFAULT '',
  shift_hours TEXT NOT NULL DEFAULT '8',
  pay_per_person REAL NOT NULL DEFAULT 0 CHECK (pay_per_person >= 0),
  person_count INTEGER NOT NULL DEFAULT 1 CHECK (person_count >= 1 AND person_count <= 100),
  rate REAL NOT NULL DEFAULT 1 CHECK (rate >= 0),
  entry_count INTEGER NOT NULL DEFAULT 0 CHECK (entry_count >= 0),
  total_pieces INTEGER NOT NULL DEFAULT 0 CHECK (total_pieces >= 0),
  total_overtime_hours REAL NOT NULL DEFAULT 0 CHECK (total_overtime_hours >= 0),
  total_overtime_pay REAL NOT NULL DEFAULT 0 CHECK (total_overtime_pay >= 0),
  base_payout REAL NOT NULL DEFAULT 0 CHECK (base_payout >= 0),
  total_payout REAL NOT NULL DEFAULT 0 CHECK (total_payout >= 0),
  net_amount REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS checking_shift_people (
  id TEXT PRIMARY KEY,
  shift_id TEXT NOT NULL,
  person_index INTEGER NOT NULL CHECK (person_index >= 0),
  person_name TEXT NOT NULL DEFAULT '',
  overtime_hours REAL NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0),
  overtime_pay REAL NOT NULL DEFAULT 0 CHECK (overtime_pay >= 0),
  quit_at INTEGER,
  total_pieces INTEGER NOT NULL DEFAULT 0 CHECK (total_pieces >= 0),
  FOREIGN KEY (shift_id) REFERENCES checking_shift_meta(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS checking_shift_entries (
  id TEXT PRIMARY KEY,
  shift_id TEXT NOT NULL,
  person_id TEXT NOT NULL,
  pi_no TEXT NOT NULL DEFAULT '',
  article_no TEXT NOT NULL DEFAULT '',
  pieces INTEGER NOT NULL CHECK (pieces >= 1),
  recorded_at INTEGER NOT NULL,
  FOREIGN KEY (shift_id) REFERENCES checking_shift_meta(id) ON DELETE CASCADE,
  FOREIGN KEY (person_id) REFERENCES checking_shift_people(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_checking_people_shift
  ON checking_shift_people(shift_id, person_index);

CREATE INDEX IF NOT EXISTS idx_checking_entries_shift
  ON checking_shift_entries(shift_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_checking_entries_pi_article
  ON checking_shift_entries(pi_no, article_no);

CREATE INDEX IF NOT EXISTS idx_checking_entries_article
  ON checking_shift_entries(article_no);

-- PACKING (normalized active/archived days)
CREATE TABLE IF NOT EXISTS packing_day_meta (
  id TEXT PRIMARY KEY,
  contractor_name TEXT NOT NULL DEFAULT '',
  team_lead TEXT NOT NULL DEFAULT '',
  person_count INTEGER NOT NULL DEFAULT 0 CHECK (person_count >= 0),
  entry_count INTEGER NOT NULL DEFAULT 0 CHECK (entry_count >= 0),
  total_packets INTEGER NOT NULL DEFAULT 0 CHECK (total_packets >= 0),
  total_payout REAL NOT NULL DEFAULT 0 CHECK (total_payout >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS packing_day_people (
  id TEXT PRIMARY KEY,
  day_id TEXT NOT NULL,
  person_index INTEGER NOT NULL CHECK (person_index >= 0),
  person_name TEXT NOT NULL DEFAULT '',
  quit_at INTEGER,
  total_packets INTEGER NOT NULL DEFAULT 0 CHECK (total_packets >= 0),
  total_payout REAL NOT NULL DEFAULT 0 CHECK (total_payout >= 0),
  FOREIGN KEY (day_id) REFERENCES packing_day_meta(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS packing_day_entries (
  id TEXT PRIMARY KEY,
  day_id TEXT NOT NULL,
  person_id TEXT NOT NULL,
  pi_no TEXT NOT NULL DEFAULT '',
  article_no TEXT NOT NULL DEFAULT '',
  packets INTEGER NOT NULL CHECK (packets >= 1),
  price_per_pack REAL NOT NULL DEFAULT 0 CHECK (price_per_pack >= 0),
  amount REAL NOT NULL DEFAULT 0 CHECK (amount >= 0),
  recorded_at INTEGER NOT NULL,
  FOREIGN KEY (day_id) REFERENCES packing_day_meta(id) ON DELETE CASCADE,
  FOREIGN KEY (person_id) REFERENCES packing_day_people(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_packing_people_day
  ON packing_day_people(day_id, person_index);

CREATE INDEX IF NOT EXISTS idx_packing_entries_day
  ON packing_day_entries(day_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_packing_entries_pi_article
  ON packing_day_entries(pi_no, article_no);

CREATE INDEX IF NOT EXISTS idx_packing_entries_article
  ON packing_day_entries(article_no);

-- EXPORT HISTORY (normalized summaries & line items linked to department_exports)
CREATE TABLE IF NOT EXISTS department_export_summaries (
  id TEXT PRIMARY KEY,
  department TEXT NOT NULL CHECK (department IN ('checking', 'packing')),
  contractor_name TEXT NOT NULL DEFAULT '',
  team_lead TEXT NOT NULL DEFAULT '',
  shift_hours TEXT NOT NULL DEFAULT '',
  pay_per_person REAL NOT NULL DEFAULT 0,
  person_count INTEGER NOT NULL DEFAULT 0,
  entry_count INTEGER NOT NULL DEFAULT 0,
  total_qty INTEGER NOT NULL DEFAULT 0,
  total_overtime_hours REAL NOT NULL DEFAULT 0,
  total_overtime_pay REAL NOT NULL DEFAULT 0,
  total_payout REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (id) REFERENCES department_exports(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS department_export_items (
  id TEXT PRIMARY KEY,
  export_id TEXT NOT NULL,
  department TEXT NOT NULL CHECK (department IN ('checking', 'packing')),
  person_name TEXT NOT NULL DEFAULT '',
  pi_no TEXT NOT NULL DEFAULT '',
  article_no TEXT NOT NULL DEFAULT '',
  qty INTEGER NOT NULL DEFAULT 0,
  unit_price REAL NOT NULL DEFAULT 0,
  amount REAL NOT NULL DEFAULT 0,
  recorded_at INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (export_id) REFERENCES department_exports(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_export_summaries_dept_created
  ON department_export_summaries(department, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_export_items_export
  ON department_export_items(export_id);

CREATE INDEX IF NOT EXISTS idx_export_items_pi_article
  ON department_export_items(department, pi_no, article_no);
