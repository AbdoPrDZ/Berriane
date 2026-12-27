-- Photographs as WebP with a small one beside them, and zipped models. Files from before are packed by the server when it starts.
alter table files add column packed boolean not null default false;
