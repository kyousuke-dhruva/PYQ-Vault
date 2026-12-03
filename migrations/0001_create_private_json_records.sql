CREATE TABLE IF NOT EXISTS private_json_records (
  record_key TEXT PRIMARY KEY NOT NULL,
  json_value TEXT NOT NULL CHECK (json_valid(json_value)),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_private_json_records_updated_at
  ON private_json_records(updated_at);
