CREATE TABLE IF NOT EXISTS articles (
  article_no TEXT PRIMARY KEY,
  article_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  fabric_type TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS article_requirements (
  req_id TEXT PRIMARY KEY,
  article_no TEXT NOT NULL REFERENCES articles(article_no) ON UPDATE CASCADE ON DELETE CASCADE,
  product TEXT NOT NULL,
  quality TEXT NOT NULL DEFAULT '',
  qty_per_piece TEXT NOT NULL DEFAULT '',
  rate REAL NOT NULL DEFAULT 0 CHECK (rate >= 0),
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS article_stock (
  stock_id TEXT PRIMARY KEY,
  article_no TEXT NOT NULL REFERENCES articles(article_no) ON UPDATE CASCADE ON DELETE CASCADE,
  colour TEXT NOT NULL DEFAULT '',
  size TEXT NOT NULL DEFAULT '',
  qty_in_stock REAL NOT NULL DEFAULT 0 CHECK (qty_in_stock >= 0),
  godown TEXT NOT NULL DEFAULT '',
  last_updated TEXT NOT NULL DEFAULT (date('now'))
);

CREATE INDEX IF NOT EXISTS idx_article_requirements_article_no ON article_requirements(article_no);
CREATE INDEX IF NOT EXISTS idx_article_stock_article_no ON article_stock(article_no);
CREATE INDEX IF NOT EXISTS idx_article_stock_colour_size ON article_stock(colour, size);

INSERT OR IGNORE INTO articles (article_no, article_name, category, fabric_type) VALUES
  ('ART-1001', 'Men''s Polo T-Shirt', 'Knitwear', 'Cotton pique'),
  ('ART-1002', 'Ladies Cotton Kurti', 'Woven', 'Cotton');

INSERT OR IGNORE INTO article_requirements (req_id, article_no, product, quality, qty_per_piece, rate, note) VALUES
  ('R-01', 'ART-1001', 'Wash tag', 'Tatetika', '1', 0.20, 'No bleeding'),
  ('R-02', 'ART-1001', 'Cotton bag', 'Carsumitted', '1 per 120 pcs', 70.00, 'Not stackable'),
  ('R-03', 'ART-1002', 'Wash tag', 'Tatetika', '1', 0.25, 'No bleeding');

INSERT OR IGNORE INTO article_stock (stock_id, article_no, colour, size, qty_in_stock, godown, last_updated) VALUES
  ('S-01', 'ART-1001', 'Navy', 'M', 100, 'Godown A', '2026-12-05'),
  ('S-02', 'ART-1001', 'Navy', 'L', 50, 'Godown A', '2026-12-05');
