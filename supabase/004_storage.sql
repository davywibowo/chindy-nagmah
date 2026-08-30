-- =========================================================================
-- HRIS Fajar Benua — Storage: leave request attachments
-- Run after 003_seed.sql. Additive migration for Phase 3 (Leave Management).
-- Path convention: {auth.uid()}/{filename} — the folder name is the
-- uploader's own auth user id, which both the insert and select policies
-- check against.
-- =========================================================================

insert into storage.buckets (id, name, public)
values ('leave-attachments', 'leave-attachments', false)
on conflict (id) do nothing;

create policy "leave_attachments_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'leave-attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "leave_attachments_select_own_or_staff"
  on storage.objects for select
  using (
    bucket_id = 'leave-attachments'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_hr_or_admin()
    )
  );

create policy "leave_attachments_delete_own_pending_or_staff"
  on storage.objects for delete
  using (
    bucket_id = 'leave-attachments'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_hr_or_admin()
    )
  );
