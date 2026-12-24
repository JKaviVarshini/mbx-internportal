-- Resume storage and assessment state for resume-based intern screening.

alter table intern.interns
  add column if not exists resume_path text;

create table if not exists intern.assessments (
  id uuid primary key default gen_random_uuid(),
  intern_id uuid not null references intern.interns(id) on delete cascade,
  status text not null default 'assigned'
    check (status in ('assigned', 'in_progress', 'submitted', 'expired')),
  duration_seconds integer not null default 480,
  assigned_at timestamptz not null default now(),
  started_at timestamptz,
  expires_at timestamptz,
  submitted_at timestamptz,
  questions jsonb not null default '[]'::jsonb,
  answers jsonb not null default '{}'::jsonb,
  score numeric,
  total_points integer,
  anti_cheat_events jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists assessments_one_active_per_intern
  on intern.assessments (intern_id)
  where status in ('assigned', 'in_progress');

create index if not exists assessments_intern_id_idx
  on intern.assessments (intern_id);

insert into storage.buckets (id, name, public)
values ('intern-resumes', 'intern-resumes', false)
on conflict (id) do nothing;

create policy "Candidates can upload their own resume"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'intern-resumes'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Candidates can read their own resume"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'intern-resumes'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

alter table intern.assessments enable row level security;

create policy "Candidates can read their assessments"
  on intern.assessments for select
  using (
    exists (
      select 1 from intern.interns
      where interns.id = assessments.intern_id
        and interns.user_id = auth.uid()
    )
  );

create policy "Candidates can update their assessments"
  on intern.assessments for update
  using (
    exists (
      select 1 from intern.interns
      where interns.id = assessments.intern_id
        and interns.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from intern.interns
      where interns.id = assessments.intern_id
        and interns.user_id = auth.uid()
    )
  );
