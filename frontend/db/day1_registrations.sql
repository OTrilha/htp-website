-- Day 1 (open day) registrations, replacing Luma. Run once against the Neon
-- database (DATABASE_URL), the same way db/waitlist.sql was applied.
-- This creates the table if it does not exist yet.

create table if not exists day1_registrations (
  id                      uuid primary key default gen_random_uuid(),
  email                   text        not null unique, -- stored lowercased and trimmed
  name                    text        not null,
  -- phone, city, state, education_level and the privacy consent may be null
  -- only for rows created by the approval run (source = 'hackathon').
  phone                   text,
  city                    text,
  state                   text,                        -- UF, e.g. PB
  education_level         text,                        -- high_school | technical | undergrad | graduate | graduated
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

  consent_privacy_version text,
  consent_privacy_at      timestamptz,
  consent_sponsors        boolean     not null default false,
  consent_sponsors_at     timestamptz,

  user_agent              text,
  source                  text,                        -- register | hackathon

  constraint day1_registrations_required_fields check (
    coalesce(source, '') = 'hackathon'
    or (
      phone is not null and city is not null and state is not null
      and education_level is not null
      and consent_privacy_version is not null and consent_privacy_at is not null
    )
  )
);

create index if not exists day1_registrations_created_at_idx on day1_registrations (created_at);
create index if not exists day1_registrations_status_idx on day1_registrations (status);
