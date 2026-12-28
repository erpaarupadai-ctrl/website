-- Repair article columns for databases where migration 0007 was recorded
-- before its schema changes were applied.
ALTER TABLE articles ADD COLUMN IF NOT EXISTS consumption_value REAL NOT NULL DEFAULT 0 CHECK (consumption_value >= 0);
ALTER TABLE articles ADD COLUMN IF NOT EXISTS colors TEXT NOT NULL DEFAULT '[]';
