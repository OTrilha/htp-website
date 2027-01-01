-- Day 1 (open day) registrations, replacing Luma. Run once against the Neon
-- database (DATABASE_URL), the same way db/waitlist.sql was applied.
-- Safe to re-run: every statement is "if not exists".

create table if not exists day1_registrations (
  id                      uuid primary key default gen_random_uuid(),
  email                   text        not null unique, -- stored lowercased and trimmed
  name                    text        not null,
  phone                   text        not null,
  city                    text        not null,
  state                   text        not null,        -- UF, e.g. PB
  education_level         text        not null,        -- high_school | technical | undergrad | graduate | graduated
  institution             text,
  course                  text,                        -- optional for people who are not students
  linkedin                text,
  locale                  text        not null default 'pt',

  -- pending until the approval run (scripts/approve-day1.ts) decides.
  status                  text        not null default 'pending'
                          check (status in ('pending', 'approved', 'waitlist', 'declined', 'cancelled')),
  created_at              timestamptz not null default now(), -- queue order
  approved_at             timestamptz,
  checked_in_at           timestamptz,

  consent_privacy_version text        not null,
  consent_privacy_at      timestamptz not null,
  consent_sponsors        boolean     not null default false,
  consent_sponsors_at     timestamptz,

  user_agent              text,
  source                  text
);

create index if not exists day1_registrations_created_at_idx on day1_registrations (created_at);
create index if not exists day1_registrations_status_idx on day1_registrations (status);
