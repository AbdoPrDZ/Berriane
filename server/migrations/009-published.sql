-- Models of ordinary buildings that everybody sees in the town. This is a copy in the form of the town, in three levels of detail.
-- The file that was sent stays private. Taking a model out of the town deletes its row.
create table published (
  -- A new one each time, so a browser may keep what it has.
  id uuid primary key default gen_random_uuid(),
  contribution uuid not null unique references contributions (id),
  file uuid not null references files (id) on delete cascade,
  fine bytea not null,
  middle bytea not null,
  far bytea not null,
  -- Triangles of the three forms, and the height in metres.
  about jsonb not null,
  who uuid references people (id),
  created_at timestamptz not null default now()
);
