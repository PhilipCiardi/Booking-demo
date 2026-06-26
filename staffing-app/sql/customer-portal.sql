-- Kör detta i Supabase SQL Editor
-- Kundportal: koppla en kundförfrågan till det uppdrag som skapas av admin,
-- så inloggade kunder kan se status och uppdragsdetaljer för sin bokning.

alter table public.customer_requests
  add column if not exists assignment_id uuid references public.assignments(id);
