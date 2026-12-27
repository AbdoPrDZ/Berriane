-- Whether somebody's name may stand on the public pages. Nobody's does unless they say so.
alter table people add column public boolean not null default false;

-- Only how many there were on a day. Nothing about who.
create table visits (
  day date primary key,
  count integer not null
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  words text not null,
  -- How to answer, in own words: a telephone number, an address, or nothing.
  reach text not null,
  person uuid references people (id),
  created_at timestamptz not null default now(),
  done_at timestamptz
);

create index messages_by_age on messages (created_at desc, id);
