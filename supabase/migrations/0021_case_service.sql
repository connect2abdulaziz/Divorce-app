-- Step 2: Serve the other spouse — intake fields, proof upload, staff verification.

create table public.case_service (
  case_id uuid primary key references public.cases (id) on delete cascade,
  service_method text
    check (service_method is null or service_method in ('acceptance', 'process_server', 'other')),
  service_address text,
  service_completed_on date,
  proof_filed boolean,
  court_case_number text,
  petition_filed_on date,
  proof_storage_path text,
  proof_file_name text,
  proof_content_type text,
  proof_uploaded_at timestamptz,
  proof_uploaded_by uuid references public.profiles (id) on delete set null,
  proof_verified boolean not null default false,
  proof_verified_at timestamptz,
  proof_verified_by uuid references public.profiles (id) on delete set null,
  staff_notes text,
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'awaiting_proof', 'needs_review', 'verified')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint case_service_address_len check (service_address is null or char_length(service_address) <= 500),
  constraint case_service_case_number_len check (court_case_number is null or char_length(court_case_number) <= 80),
  constraint case_service_notes_len check (staff_notes is null or char_length(staff_notes) <= 4000)
);

create index case_service_status_idx on public.case_service (status);
create index case_service_method_idx on public.case_service (service_method);

create trigger case_service_touch_updated_at
  before update on public.case_service
  for each row execute function public.touch_updated_at();

alter table public.case_service enable row level security;

create policy "case_service_select_owner_or_staff"
  on public.case_service for select
  using (public.is_case_owner(case_id) or public.is_staff());

create policy "case_service_insert_owner_or_staff"
  on public.case_service for insert
  with check (public.is_case_owner(case_id) or public.is_staff());

create policy "case_service_update_owner_or_staff"
  on public.case_service for update
  using (public.is_case_owner(case_id) or public.is_staff())
  with check (public.is_case_owner(case_id) or public.is_staff());

create policy "case_service_delete_owner_or_staff"
  on public.case_service for delete
  using (public.is_case_owner(case_id) or public.is_staff());

grant select, insert, update, delete on public.case_service to authenticated;

-- Private bucket for signed proof PDFs / images (max 10 MB).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'case-service-proofs',
  'case-service-proofs',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Paths are "{case_id}/{filename}". Owners and staff can read/write their case folder.
create policy "case_service_proofs_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'case-service-proofs'
    and (
      public.is_staff()
      or public.is_case_owner((storage.foldername(name))[1]::uuid)
    )
  );

create policy "case_service_proofs_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'case-service-proofs'
    and (
      public.is_staff()
      or public.is_case_owner((storage.foldername(name))[1]::uuid)
    )
  );

create policy "case_service_proofs_update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'case-service-proofs'
    and (
      public.is_staff()
      or public.is_case_owner((storage.foldername(name))[1]::uuid)
    )
  )
  with check (
    bucket_id = 'case-service-proofs'
    and (
      public.is_staff()
      or public.is_case_owner((storage.foldername(name))[1]::uuid)
    )
  );

create policy "case_service_proofs_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'case-service-proofs'
    and (
      public.is_staff()
      or public.is_case_owner((storage.foldername(name))[1]::uuid)
    )
  );
