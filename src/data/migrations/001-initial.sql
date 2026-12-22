PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS clubs (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  hash TEXT NOT NULL,
  club_id INTEGER REFERENCES clubs(id)
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  club_id INTEGER NOT NULL REFERENCES clubs(id),
  title TEXT NOT NULL,
  venue TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 0)
);
CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY,
  member_id INTEGER NOT NULL REFERENCES users(id),
  event_id INTEGER NOT NULL REFERENCES events(id),
  UNIQUE (member_id, event_id)
);
CREATE INDEX IF NOT EXISTS registrations_by_event ON registrations(event_id);
CREATE TABLE IF NOT EXISTS sessions (
  fingerprint TEXT PRIMARY KEY,
  member_id INTEGER NOT NULL REFERENCES users(id),
  expires INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS github_identities (
  github_id TEXT PRIMARY KEY,
  member_id INTEGER NOT NULL UNIQUE REFERENCES users(id)
);
