create table contributions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('photos', 'model')),
  -- The place: a landmark by its name in data/landmarks.json, a point in metres of the town, or both.
  landmark text,
  x double precision,
  z double precision,
  words text not null,
  taken text not null,
  credit text not null,
  -- Empty when it was sent without an account.
  person uuid references people (id),
  status text not null default 'received' check (status in ('received', 'accepted', 'rejected', 'built')),
  sort text check (sort in ('town', 'reference', 'history')),
  -- From the team to the person.
  note text not null default '',
  created_at timestamptz not null default now(),
  -- When an administrator removed the files.
  cleared_at timestamptz,
  constraint has_place check (landmark is not null or x is not null),
  constraint whole_point check ((x is null) = (z is null)),
  constraint sorted check (status not in ('accepted', 'built') or sort is not null)
);

create index contributions_by_status on contributions (status, created_at, id);
create index contributions_by_person on contributions (person, created_at desc);

create table files (
  -- Also the name of the file on the disk.
  id uuid primary key,
  -- As a hash. Whoever has it may put the file into one contribution.
  secret text unique,
  contribution uuid references contributions (id),
  -- The order in which they were sent.
  place integer,
  kind text not null check (kind in ('photo', 'model')),
  bytes integer not null,
  about jsonb not null,
  created_at timestamptz not null default now(),
  constraint one_owner check ((secret is null) = (contribution is not null))
);

create index files_by_contribution on files (contribution, place);

alter table events add column contribution uuid references contributions (id);
