-- One row per submission. Deliberately no IP, user agent or other request metadata.
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  message TEXT NOT NULL,
  page TEXT
);
