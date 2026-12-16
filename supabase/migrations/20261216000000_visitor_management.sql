-- =====================================================================
-- Pay&Serve — Smart Visitor Management System
-- Database schema, Row Level Security and Storage policies (Supabase)
-- =====================================================================
-- Run this once in the Supabase SQL editor (or `supabase db push`).
-- All check-in timestamps are produced by the database clock and
-- presented in Asia/Kolkata. Visitors can never write timestamps.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Lookup tables
-- ---------------------------------------------------------------------
create table if not exists public.visitor_categories (
  slug        text primary key,
  name        text not null,
  description text,
  sort_order  int  not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.departments (
  id         serial primary key,
  name       text not null unique,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  full_name  text,
  role       text not null default 'admin' check (role in ('admin', 'receptionist')),
  created_at timestamptz not null default now()
);

-- Single-row settings table the admin controls.
create table if not exists public.app_settings (
  id             int primary key default 1 check (id = 1),
  photo_required boolean not null default true,
  updated_at     timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Visitors
-- ---------------------------------------------------------------------
create sequence if not exists public.visitor_code_seq start 1001;

create table if not exists public.visitors (
  id                 uuid primary key default gen_random_uuid(),
  visitor_code       text not null unique,
  submission_key     uuid not null unique,          -- idempotency key: blocks duplicate submits
  category_slug      text not null references public.visitor_categories (slug),

  -- Personal information
  full_name          text not null check (char_length(full_name) between 2 and 120),
  mobile             text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  email              text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  gender             text check (gender is null or gender in ('male', 'female', 'other', 'prefer_not_to_say')),
  age                int  check (age is null or age between 10 and 120),
  address            text not null,
  city               text not null,
  state              text not null,

  -- Visit information
  purpose            text not null,
  person_to_meet     text not null,
  department_id      int references public.departments (id) on delete set null,
  appointment_status text not null check (appointment_status in ('with_appointment', 'without_appointment')),
  message            text,

  -- Organisation (business partner / interviewer / HR) & employee guests
  company_name       text,
  relationship       text,

  -- Interview candidate / job seeker
  position_applied   text,
  experience_level   text check (experience_level is null or experience_level in ('fresher', 'experienced')),
  experience_years   numeric(4,1),
  qualification      text,
  interview_round    text,
  interviewer_name   text,
  resume_path        text,

  -- LDP customer
  business_name      text,
  business_type      text,
  loan_requirement   numeric(14,2),
  business_city      text,
  visit_reason       text,

  -- Photograph (Supabase Storage path in the private `visitor-files` bucket)
  photo_path         text,

  -- Status & server-controlled timestamps
  status             text not null default 'checked_in' check (status in ('checked_in', 'checked_out')),
  visit_date         date not null,                 -- registration date in Asia/Kolkata
  registered_at      timestamptz not null default now(),
  submitted_at       timestamptz not null default now(),
  checked_in_at      timestamptz,
  checked_out_at     timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists visitors_visit_date_idx   on public.visitors (visit_date desc);
create index if not exists visitors_registered_idx   on public.visitors (registered_at desc);
create index if not exists visitors_category_idx     on public.visitors (category_slug);
create index if not exists visitors_department_idx   on public.visitors (department_id);
create index if not exists visitors_status_idx       on public.visitors (status);
create index if not exists visitors_mobile_idx       on public.visitors (mobile);
create index if not exists visitors_name_idx    on public.visitors (lower(full_name));

-- ---------------------------------------------------------------------
-- Visit logs (audit trail of every registration / check-in / check-out / edit)
-- ---------------------------------------------------------------------
create table if not exists public.visit_logs (
  id           bigserial primary key,
  visitor_id   uuid not null references public.visitors (id) on delete cascade,
  action       text not null check (action in ('registered', 'checked_in', 'checked_out', 'updated')),
  performed_by uuid references auth.users (id) on delete set null,
  note         text,
  created_at   timestamptz not null default now()
);
create index if not exists visit_logs_visitor_idx on public.visit_logs (visitor_id, created_at desc);

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

-- Server-controlled values on insert: timestamps, IST date, visitor code.
create or replace function public.visitors_before_insert()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  ist timestamp := (now() at time zone 'Asia/Kolkata');
begin
  new.registered_at  := now();
  new.submitted_at   := now();
  new.created_at     := now();
  new.updated_at     := now();
  new.checked_in_at  := now();
  new.checked_out_at := null;
  new.status         := 'checked_in';
  new.visit_date     := ist::date;
  new.visitor_code   := 'PS' || to_char(ist, 'YYMMDD') || '-' || lpad(nextval('public.visitor_code_seq')::text, 5, '0');
  return new;
end;
$$;

-- Protect immutable columns and stamp check-in / check-out on status change.
create or replace function public.visitors_before_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.id             := old.id;
  new.visitor_code   := old.visitor_code;
  new.submission_key := old.submission_key;
  new.registered_at  := old.registered_at;
  new.submitted_at   := old.submitted_at;
  new.visit_date     := old.visit_date;
  new.created_at     := old.created_at;
  new.updated_at     := now();

  if new.status is distinct from old.status then
    if new.status = 'checked_in' then
      new.checked_in_at  := now();
      new.checked_out_at := null;
    else
      new.checked_out_at := now();
    end if;
  else
    new.checked_in_at  := old.checked_in_at;
    new.checked_out_at := old.checked_out_at;
  end if;
  return new;
end;
$$;

create or replace function public.visitors_after_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.visit_logs (visitor_id, action, note)
    values (new.id, 'registered', 'Self-registered at reception');
  elsif new.status is distinct from old.status then
    insert into public.visit_logs (visitor_id, action, performed_by)
    values (new.id, new.status, auth.uid());
  else
    insert into public.visit_logs (visitor_id, action, performed_by, note)
    values (new.id, 'updated', auth.uid(), 'Record edited by admin');
  end if;
  return new;
end;
$$;

drop trigger if exists visitors_before_insert on public.visitors;
create trigger visitors_before_insert before insert on public.visitors
  for each row execute function public.visitors_before_insert();

drop trigger if exists visitors_before_update on public.visitors;
create trigger visitors_before_update before update on public.visitors
  for each row execute function public.visitors_before_update();

drop trigger if exists visitors_after_write on public.visitors;
create trigger visitors_after_write after insert or update on public.visitors
  for each row execute function public.visitors_after_write();

-- ---------------------------------------------------------------------
-- Dashboard statistics & analytics (admin only)
-- ---------------------------------------------------------------------
create or replace function public.dashboard_stats()
returns json
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
  result json;
begin
  if not public.is_admin() then
    raise exception 'not authorised' using errcode = '42501';
  end if;
  select json_build_object(
    'today',        count(*) filter (where visit_date = today),
    'month',        count(*) filter (where date_trunc('month', visit_date) = date_trunc('month', today)),
    'interview',    count(*) filter (where category_slug = 'interview' and date_trunc('month', visit_date) = date_trunc('month', today)),
    'ldp',          count(*) filter (where category_slug = 'ldp-customer' and date_trunc('month', visit_date) = date_trunc('month', today)),
    'general',      count(*) filter (where category_slug = 'general' and date_trunc('month', visit_date) = date_trunc('month', today)),
    'checked_in',   count(*) filter (where status = 'checked_in'),
    'total',        count(*)
  ) into result
  from public.visitors;
  return result;
end;
$$;

create or replace function public.visitor_analytics(from_date date, to_date date)
returns json
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  result json;
begin
  if not public.is_admin() then
    raise exception 'not authorised' using errcode = '42501';
  end if;

  with v as (
    select * from public.visitors where visit_date between from_date and to_date
  )
  select json_build_object(
    'daily', coalesce((
      select json_agg(json_build_object('date', d::date, 'count', coalesce(c.n, 0)) order by d)
      from generate_series(from_date, to_date, interval '1 day') d
      left join (select visit_date, count(*) n from v group by visit_date) c on c.visit_date = d::date
    ), '[]'::json),
    'monthly', coalesce((
      select json_agg(json_build_object('month', to_char(m, 'YYYY-MM'), 'count', n) order by m)
      from (select date_trunc('month', visit_date) m, count(*) n from v group by 1) x
    ), '[]'::json),
    'categories', coalesce((
      select json_agg(json_build_object('slug', c.slug, 'name', c.name, 'count', coalesce(x.n, 0)) order by c.sort_order)
      from public.visitor_categories c
      left join (select category_slug, count(*) n from v group by 1) x on x.category_slug = c.slug
    ), '[]'::json),
    'departments', coalesce((
      select json_agg(json_build_object('name', coalesce(d.name, 'Unassigned'), 'count', x.n) order by x.n desc)
      from (select department_id, count(*) n from v group by 1) x
      left join public.departments d on d.id = x.department_id
    ), '[]'::json),
    'total', (select count(*) from v)
  ) into result;
  return result;
end;
$$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.visitor_categories enable row level security;
alter table public.departments        enable row level security;
alter table public.admin_users        enable row level security;
alter table public.app_settings       enable row level security;
alter table public.visitors           enable row level security;
alter table public.visit_logs         enable row level security;

-- Public kiosk may read active lookups and the photo setting. Nothing else.
drop policy if exists "categories readable" on public.visitor_categories;
create policy "categories readable" on public.visitor_categories
  for select using (is_active or public.is_admin());
drop policy if exists "categories admin write" on public.visitor_categories;
create policy "categories admin write" on public.visitor_categories
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "departments readable" on public.departments;
create policy "departments readable" on public.departments
  for select using (is_active or public.is_admin());
drop policy if exists "departments admin write" on public.departments;
create policy "departments admin write" on public.departments
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "settings readable" on public.app_settings;
create policy "settings readable" on public.app_settings
  for select using (true);
drop policy if exists "settings admin update" on public.app_settings;
create policy "settings admin update" on public.app_settings
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins see admins" on public.admin_users;
create policy "admins see admins" on public.admin_users
  for select using (public.is_admin());

-- Visitor records: admins only. Visitors register through the server API
-- (service role, server-side validation) so there is no anon insert policy.
drop policy if exists "admins read visitors" on public.visitors;
create policy "admins read visitors" on public.visitors
  for select using (public.is_admin());
drop policy if exists "admins update visitors" on public.visitors;
create policy "admins update visitors" on public.visitors
  for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins delete visitors" on public.visitors;
create policy "admins delete visitors" on public.visitors
  for delete using (public.is_admin());

drop policy if exists "admins read logs" on public.visit_logs;
create policy "admins read logs" on public.visit_logs
  for select using (public.is_admin());

revoke all on public.visitors, public.visit_logs, public.admin_users from anon;
grant select on public.visitor_categories, public.departments, public.app_settings to anon, authenticated;
grant select, update, delete on public.visitors to authenticated;
grant select on public.visit_logs, public.admin_users to authenticated;
grant insert, update, delete on public.departments, public.visitor_categories to authenticated;
grant update on public.app_settings to authenticated;
grant usage on sequence public.departments_id_seq to authenticated;
grant execute on function public.dashboard_stats(), public.visitor_analytics(date, date), public.is_admin() to authenticated;
revoke execute on function public.dashboard_stats(), public.visitor_analytics(date, date) from anon;

-- ---------------------------------------------------------------------
-- Storage: private bucket for photographs and résumés
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'visitor-files', 'visitor-files', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp',
        'application/pdf', 'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
on conflict (id) do update set public = false;

drop policy if exists "admins read visitor files" on storage.objects;
create policy "admins read visitor files" on storage.objects
  for select using (bucket_id = 'visitor-files' and public.is_admin());
drop policy if exists "admins delete visitor files" on storage.objects;
create policy "admins delete visitor files" on storage.objects
  for delete using (bucket_id = 'visitor-files' and public.is_admin());

-- ---------------------------------------------------------------------
-- Seed data
-- ---------------------------------------------------------------------
insert into public.visitor_categories (slug, name, description, sort_order) values
  ('interview',        'Job Applicant / Interview Candidate', 'Here for a scheduled interview',          1),
  ('ldp-customer',     'LDP Customer',                       'Loan & business-development customers',   2),
  ('interviewer-hr',   'Interviewer / HR Visitor',           'External panelists and HR partners',      3),
  ('business-partner', 'Business Partner',                   'Partners, vendors and merchants',         4),
  ('general',          'General Visitor',                    'Any other planned visit',                 5),
  ('job-seeker',       'Job Seeker',                         'Dropping in to explore openings',         6),
  ('employee-guest',   'Employee Guest',                     'Family or friends of an employee',        7),
  ('other',            'Other',                              'Something else',                          8)
on conflict (slug) do update set name = excluded.name, description = excluded.description, sort_order = excluded.sort_order;

insert into public.departments (name) values
  ('Human Resources'), ('LDP / Lending'), ('Sales & Partnerships'), ('Operations'),
  ('Finance & Accounts'), ('Technology'), ('Customer Support'), ('Compliance & Legal'),
  ('Marketing'), ('Management')
on conflict (name) do nothing;
