create table people (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  role text not null check (role in ('contributor', 'auditor', 'developer', 'admin')),
  -- A Google account.
  google_id text unique,
  email text,
  -- A local account. The name is stored in small letters, the password as a hash.
  username text unique,
  password text,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint one_kind check (
    (google_id is not null and email is not null and username is null and password is null)
    or (google_id is null and email is null and username is not null and password is not null)
  )
);

create index people_by_age on people (created_at desc, id);

create table links (
  id uuid primary key default gen_random_uuid(),
  secret text not null unique,
  kind text not null check (kind in ('invitation', 'password')),
  -- An invitation says for whom it is and what they may do.
  name text,
  role text check (role in ('contributor', 'auditor', 'developer', 'admin')),
  -- A link for a new password belongs to a person.
  person uuid references people (id),
  -- Empty when it was made on the server.
  made_by uuid references people (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  constraint says_enough check (
    (kind = 'invitation' and name is not null and role is not null and person is null)
    or (kind = 'password' and name is null and role is null and person is not null)
  )
);

create table sessions (
  secret text primary key,
  person uuid not null references people (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index sessions_by_person on sessions (person);

create table events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  -- Empty when it was done on the server.
  who uuid references people (id),
  what text not null,
  person uuid references people (id),
  -- Links that were taken back are gone, so nothing refers to them.
  link uuid
);
