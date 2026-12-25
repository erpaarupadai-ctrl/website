CREATE TABLE IF NOT EXISTS department_exports (
  id TEXT PRIMARY KEY,
  department TEXT NOT NULL CHECK (department IN ('checking', 'packing')),
  created_at TEXT NOT NULL,
  payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_department_exports_department_created
  ON department_exports(department, created_at DESC);
