-- The pictures that people show beside their name. Small, so they are in the database and in its daily copy.
create table faces (
  -- A new one for each picture, so a browser may keep what it has.
  id uuid primary key default gen_random_uuid(),
  picture bytea not null
);

alter table people add column face uuid unique references faces (id);
