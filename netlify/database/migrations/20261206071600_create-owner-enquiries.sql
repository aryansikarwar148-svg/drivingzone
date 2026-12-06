CREATE TABLE owner_enquiries (
  id TEXT PRIMARY KEY,
  owner_name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  city TEXT NOT NULL,
  vehicle_model TEXT NOT NULL,
  registration_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'New',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX owner_enquiries_created_at_idx ON owner_enquiries (created_at DESC);
