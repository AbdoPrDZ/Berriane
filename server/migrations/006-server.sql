-- Until when the server is paid. Everybody may see it. There is only one row.
create table server (
  only_one boolean primary key default true check (only_one),
  paid_until date
);
insert into server default values;
