insert into storage.buckets (id, name, public)
values ('intern-resumes', 'intern-resumes', true)
on conflict (id) do update
set public = true;

drop policy if exists "Candidates can upload their own resume"
	on storage.objects;

create policy "Candidates can upload their own resume"
	on storage.objects for insert
	to authenticated
	with check (
		bucket_id = 'intern-resumes'
		and (storage.foldername(name))[1] = (select auth.uid()::text)
	);