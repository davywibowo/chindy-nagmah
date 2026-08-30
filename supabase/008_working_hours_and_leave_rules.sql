-- =========================================================================
-- HRIS Fajar Benua — Working hours business rule (Batch C2)
-- Run after 007_employee_id_login_and_import.sql. Additive: updates
-- existing system_settings values, does not touch 001-007.
--
-- Business rule: 08:00 sharp is on time, 08:01 is already late — no grace
-- period. The seed data in 003_seed.sql set late_tolerance_minutes to 15,
-- which contradicted this; the late-detection code itself (in
-- services/attendance.ts) already implements "checkIn > start + tolerance"
-- correctly, so setting tolerance to 0 here is the only change needed to
-- make 08:00 → on time, 08:01 → late.
-- =========================================================================

update system_settings
set value = '0', updated_at = now()
where key = 'late_tolerance_minutes';

-- Not read by any late-detection logic (only work_start_time + tolerance
-- are), but documents company hours (08:00–17:00) for future UI/reporting
-- use, following the same key/value pattern already used for the other
-- attendance settings instead of introducing a new mechanism for it.
insert into system_settings (key, value)
values ('work_end_time', '"17:00"')
on conflict (key) do update set value = excluded.value, updated_at = now();
