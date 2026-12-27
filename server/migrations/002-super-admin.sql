alter table people drop constraint people_role_check;
alter table people add constraint people_role_check
  check (role in ('contributor', 'auditor', 'developer', 'admin', 'super-admin'));

alter table links drop constraint links_role_check;
alter table links add constraint links_role_check
  check (role in ('contributor', 'auditor', 'developer', 'admin', 'super-admin'));
