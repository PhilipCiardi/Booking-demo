-- ============================================================
-- Staffly – Supabase schema
-- Kör detta i Supabase Dashboard > SQL Editor
-- ============================================================

-- Profiles (extends auth.users, skapas vid registrering)
create table public.profiles (
  id         uuid references auth.users on delete cascade primary key,
  role       text not null check (role in ('admin', 'staff', 'customer')),
  full_name  text not null,
  phone      text,
  created_at timestamptz default now()
);

-- Personal-detaljer (fylls i efter registrering)
create table public.staff_details (
  id         uuid references public.profiles(id) on delete cascade primary key,
  experience text,
  roles      text[] default '{}',  -- t.ex. ['bartender', 'servitör', 'värd']
  bio        text
);

-- Kund-detaljer
create table public.customer_details (
  id             uuid references public.profiles(id) on delete cascade primary key,
  company        text,
  contact_person text
);

-- Uppdrag (skapas av admin)
create table public.assignments (
  id            uuid default gen_random_uuid() primary key,
  title         text not null,
  date          date not null,
  start_time    time not null,
  end_time      time,
  location      text not null,
  description   text,
  role          text not null,   -- t.ex. 'bartender', 'servitör', 'värd'
  staff_needed  int  not null default 1,
  status        text default 'open' check (status in ('open', 'closed', 'cancelled')),
  created_by    uuid references public.profiles(id),
  created_at    timestamptz default now()
);

-- Ansökningar (personal tackar ja/nej till uppdrag)
create table public.assignment_applications (
  id            uuid default gen_random_uuid() primary key,
  assignment_id uuid references public.assignments(id) on delete cascade,
  staff_id      uuid references public.profiles(id) on delete cascade,
  status        text default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  applied_at    timestamptz default now(),
  unique (assignment_id, staff_id)
);

-- Kundförfrågningar (kunder skickar in behov)
create table public.customer_requests (
  id           uuid default gen_random_uuid() primary key,
  customer_id  uuid references public.profiles(id) on delete cascade,
  event_type   text not null,    -- t.ex. 'Bröllop', 'Företagsevent', 'Fest'
  event_date   date not null,
  staff_count  int  not null,
  roles_needed text[] default '{}',
  description  text,
  status       text default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at   timestamptz default now()
);

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================

alter table public.profiles               enable row level security;
alter table public.staff_details          enable row level security;
alter table public.customer_details       enable row level security;
alter table public.assignments            enable row level security;
alter table public.assignment_applications enable row level security;
alter table public.customer_requests      enable row level security;

-- Profiles: alla inloggade kan läsa, bara egna kan uppdateras
create policy "Profiles: read all" on public.profiles
  for select using (auth.role() = 'authenticated');

create policy "Profiles: insert own" on public.profiles
  for insert with check (auth.uid() = id);

create policy "Profiles: update own" on public.profiles
  for update using (auth.uid() = id);

-- Assignments: alla inloggade kan se öppna uppdrag
create policy "Assignments: read open" on public.assignments
  for select using (auth.role() = 'authenticated');

create policy "Assignments: admin insert" on public.assignments
  for insert with check (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "Assignments: admin update" on public.assignments
  for update using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

-- Applications: personal ser sina egna, admin ser alla
create policy "Applications: staff own" on public.assignment_applications
  for select using (
    staff_id = auth.uid() or
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "Applications: staff insert" on public.assignment_applications
  for insert with check (staff_id = auth.uid());

create policy "Applications: admin update" on public.assignment_applications
  for update using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

-- Customer requests: kunder ser sina egna, admin ser alla
create policy "Requests: customer own or admin" on public.customer_requests
  for select using (
    customer_id = auth.uid() or
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "Requests: customer insert" on public.customer_requests
  for insert with check (customer_id = auth.uid());

create policy "Requests: admin update" on public.customer_requests
  for update using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

-- Staff details: personal hanterar sina egna, admin ser alla
create policy "StaffDetails: own or admin" on public.staff_details
  for select using (
    id = auth.uid() or
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "StaffDetails: insert own" on public.staff_details
  for insert with check (id = auth.uid());

create policy "StaffDetails: update own" on public.staff_details
  for update using (id = auth.uid());
