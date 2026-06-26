-- Kör detta i Supabase SQL Editor
-- Utökar personalprofilen med ett mini-CV: kompetenskategorier + års erfarenhet

alter table public.staff_details
  add column if not exists specialties text[] default '{}',
  add column if not exists years_experience int;
