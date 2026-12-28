ALTER TABLE articles ADD COLUMN consumption_value REAL NOT NULL DEFAULT 0 CHECK (consumption_value >= 0);
ALTER TABLE articles ADD COLUMN colors TEXT NOT NULL DEFAULT '[]';
ALTER TABLE stitching_job_orders ADD COLUMN pi_total_pieces REAL;
