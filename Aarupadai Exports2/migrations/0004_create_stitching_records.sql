CREATE TABLE IF NOT EXISTS stitching_issued_vouchers (
  job_order_number TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (job_order_number) REFERENCES stitching_job_orders(job_order_number) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS stitching_received_records (
  job_order_number TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (job_order_number) REFERENCES stitching_job_orders(job_order_number) ON DELETE CASCADE
);
