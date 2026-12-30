-- Every building of a contribution, when it is about several that share walls: [{"landmark": null, "at": [x, z]}].
-- Then x and z are the middle of them all, and landmark is empty.
alter table contributions add column buildings jsonb not null default '[]';
