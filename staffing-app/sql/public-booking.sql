-- Kör detta i Supabase SQL Editor

-- 1. Gör customer_id valfritt (kunden har inget konto längre)
alter table customer_requests
  alter column customer_id drop not null;

-- 2. Lägg till kontaktfält direkt på förfrågan
alter table customer_requests
  add column if not exists contact_name text,
  add column if not exists contact_email text,
  add column if not exists contact_phone text;

-- 3. Tillåt vem som helst (även utloggade) att skicka en förfrågan
create policy "customer_requests: public insert"
on customer_requests
for insert
to anon, authenticated
with check (true);
