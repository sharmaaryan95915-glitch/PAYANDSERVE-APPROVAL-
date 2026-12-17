-- =====================================================================
-- Pay&Serve — Smart Visitor Management System
-- PostgreSQL schema. Applied automatically by scripts/migrate.mjs on
-- every start; every statement is idempotent.
-- All check-in timestamps come from the database clock and are shown
-- in Asia/Kolkata. Visitors can never write timestamps.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Lookups
-- ---------------------------------------------------------------------
create table if not exists visitor_categories (
  slug        text primary key,
  name        text not null,
  description text,
  sort_order  int  not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists departments (
  id         serial primary key,
  name       text not null unique,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists app_settings (
  id             int primary key default 1 check (id = 1),
  photo_required boolean not null default true,
  updated_at     timestamptz not null default now()
);
insert into app_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Admin users & sessions (passwords hashed with scrypt; tokens stored hashed)
-- ---------------------------------------------------------------------
create table if not exists admin_users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique check (email = lower(email)),
  full_name     text,
  password_hash text not null,
  role          text not null default 'admin' check (role in ('admin', 'receptionist')),
  created_at    timestamptz not null default now(),
  last_login_at timestamptz
);

create table if not exists admin_sessions (
  token_hash  text primary key,
  admin_id    uuid not null references admin_users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  user_agent  text
);
create index if not exists admin_sessions_admin_idx on admin_sessions (admin_id);
create index if not exists admin_sessions_expiry_idx on admin_sessions (expires_at);

-- ---------------------------------------------------------------------
-- Visitors
-- ---------------------------------------------------------------------
create sequence if not exists visitor_code_seq start 1001;

create table if not exists visitors (
  id                 uuid primary key default gen_random_uuid(),
  visitor_code       text not null unique,
  submission_key     uuid not null unique,          -- idempotency key: blocks duplicate submits
  category_slug      text not null references visitor_categories (slug),

  full_name          text not null check (char_length(full_name) between 2 and 120),
  mobile             text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  email              text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  gender             text check (gender is null or gender in ('male', 'female', 'other', 'prefer_not_to_say')),
  age                int  check (age is null or age between 10 and 120),
  address            text not null,
  city               text not null,
  state              text not null,

  purpose            text not null,
  person_to_meet     text not null,
  department_id      int references departments (id) on delete set null,
  appointment_status text not null check (appointment_status in ('with_appointment', 'without_appointment')),
  message            text,

  company_name       text,
  relationship       text,

  position_applied   text,
  experience_level   text check (experience_level is null or experience_level in ('fresher', 'experienced')),
  experience_years   numeric(4,1),
  qualification      text,
  interview_round    text,
  interviewer_name   text,

  business_name      text,
  business_type      text,
  loan_requirement   numeric(14,2),
  business_city      text,
  visit_reason       text,

  has_photo          boolean not null default false,
  has_resume         boolean not null default false,

  status             text not null default 'checked_in' check (status in ('checked_in', 'checked_out')),
  visit_date         date not null,
  registered_at      timestamptz not null default now(),
  submitted_at       timestamptz not null default now(),
  checked_in_at      timestamptz,
  checked_out_at     timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists visitors_visit_date_idx on visitors (visit_date desc);
create index if not exists visitors_registered_idx on visitors (registered_at desc);
create index if not exists visitors_category_idx   on visitors (category_slug);
create index if not exists visitors_department_idx on visitors (department_id);
create index if not exists visitors_status_idx     on visitors (status);
create index if not exists visitors_mobile_idx     on visitors (mobile);
create index if not exists visitors_name_idx       on visitors (lower(full_name));

-- Photos and résumés live in the database (no public file storage).
create table if not exists visitor_files (
  visitor_id uuid not null references visitors (id) on delete cascade,
  kind       text not null check (kind in ('photo', 'resume')),
  mime       text not null,
  size_bytes int  not null check (size_bytes > 0 and size_bytes <= 5242880),
  data       bytea not null,
  created_at timestamptz not null default now(),
  primary key (visitor_id, kind)
);

create table if not exists visit_logs (
  id           bigserial primary key,
  visitor_id   uuid not null references visitors (id) on delete cascade,
  action       text not null check (action in ('registered', 'checked_in', 'checked_out', 'updated')),
  performed_by uuid references admin_users (id) on delete set null,
  note         text,
  created_at   timestamptz not null default now()
);
create index if not exists visit_logs_visitor_idx on visit_logs (visitor_id, created_at desc);

-- ---------------------------------------------------------------------
-- Triggers: server-controlled values and the audit trail
-- The app sets app.admin_id (transaction-local) before admin writes.
-- ---------------------------------------------------------------------
create or replace function current_admin_id() returns uuid
language sql stable as $$
  select nullif(current_setting('app.admin_id', true), '')::uuid;
$$;

create or replace function visitors_before_insert() returns trigger
language plpgsql as $$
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
  new.visitor_code   := 'PS' || to_char(ist, 'YYMMDD') || '-' || lpad(nextval('visitor_code_seq')::text, 5, '0');
  return new;
end;
$$;

create or replace function visitors_before_update() returns trigger
language plpgsql as $$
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

create or replace function visitors_after_write() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    insert into visit_logs (visitor_id, action, note) values (new.id, 'registered', 'Self-registered at reception');
  elsif new.status is distinct from old.status then
    insert into visit_logs (visitor_id, action, performed_by) values (new.id, new.status, current_admin_id());
  elsif (new.has_photo, new.has_resume) is distinct from (old.has_photo, old.has_resume) and
        row(new.full_name) is not distinct from row(old.full_name) then
    -- file flags set right after registration: not an admin edit
    return new;
  else
    insert into visit_logs (visitor_id, action, performed_by, note) values (new.id, 'updated', current_admin_id(), 'Record edited by admin');
  end if;
  return new;
end;
$$;

drop trigger if exists visitors_before_insert on visitors;
create trigger visitors_before_insert before insert on visitors
  for each row execute function visitors_before_insert();
drop trigger if exists visitors_before_update on visitors;
create trigger visitors_before_update before update on visitors
  for each row execute function visitors_before_update();
drop trigger if exists visitors_after_write on visitors;
create trigger visitors_after_write after insert or update on visitors
  for each row execute function visitors_after_write();

-- ---------------------------------------------------------------------
-- Seed data
-- ---------------------------------------------------------------------
insert into visitor_categories (slug, name, description, sort_order) values
  ('interview',        'Job Applicant / Interview Candidate', 'Here for a scheduled interview',        1),
  ('ldp-customer',     'LDP Customer',                       'Loan & business-development customers', 2),
  ('interviewer-hr',   'Interviewer / HR Visitor',           'External panelists and HR partners',    3),
  ('business-partner', 'Business Partner',                   'Partners, vendors and merchants',       4),
  ('general',          'General Visitor',                    'Any other planned visit',               5),
  ('job-seeker',       'Job Seeker',                         'Dropping in to explore openings',       6),
  ('employee-guest',   'Employee Guest',                     'Family or friends of an employee',      7),
  ('other',            'Other',                              'Something else',                        8)
on conflict (slug) do update set name = excluded.name, description = excluded.description, sort_order = excluded.sort_order;

insert into departments (name) values
  ('Human Resources'), ('LDP / Lending'), ('Sales & Partnerships'), ('Operations'),
  ('Finance & Accounts'), ('Technology'), ('Customer Support'), ('Compliance & Legal'),
  ('Marketing'), ('Management')
on conflict (name) do nothing;
