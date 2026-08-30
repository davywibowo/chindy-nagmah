-- =========================================================================
-- HRIS Fajar Benua — Leave attachment limits (Batch A)
-- Run after 005_office_location_singleton.sql. Additive migration.
--
-- The leave request form already validates file type/size in the browser
-- for UX, but per the "server-side must also enforce this" requirement,
-- that alone isn't sufficient — a client can always be bypassed. Setting
-- these limits directly on the Storage bucket makes Supabase itself reject
-- an oversized or wrong-type upload at the infrastructure layer, regardless
-- of what any browser code does or doesn't check.
-- =========================================================================

update storage.buckets
set
  file_size_limit = 2097152, -- 2 MB, in bytes
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png']
where id = 'leave-attachments';
