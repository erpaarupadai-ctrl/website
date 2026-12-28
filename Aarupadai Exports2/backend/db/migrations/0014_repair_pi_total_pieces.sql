-- Repair databases where the original 0010 migration was recorded without
-- applying its schema change. The column is nullable to preserve old orders.
ALTER TABLE stitching_job_orders ADD COLUMN IF NOT EXISTS pi_total_pieces REAL;
