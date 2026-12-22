CREATE TABLE google_identities (
  google_sub TEXT PRIMARY KEY,
  member_id INTEGER NOT NULL UNIQUE REFERENCES users(id)
);
