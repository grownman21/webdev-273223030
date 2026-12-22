ALTER TABLE events ADD COLUMN summary TEXT NOT NULL DEFAULT '' CHECK (char_length(summary)<=500);
ALTER TABLE events ADD COLUMN tags TEXT[] NOT NULL DEFAULT '{}'
  CHECK (cardinality(tags)<=5 AND tags <@ ARRAY['workshop','talk','social','competition','meeting','training','other']::text[]);
