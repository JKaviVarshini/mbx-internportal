grant usage on schema intern to authenticated, service_role;

grant select, insert, update on table intern.assessments to authenticated;
grant select, insert, update on table intern.assessments to service_role;
