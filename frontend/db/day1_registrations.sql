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

-- Fields requested for Fundação Estudar and profile links. Also adds them if an
-- earlier version of this table already exists. Hackathon-only rows may leave them null.
alter table day1_registrations
  add column if not exists cpf                 text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  add column if not exists birth_state         text check (birth_state is null or birth_state ~ '^[A-Z]{2}$'),
  add column if not exists current_period      text,   -- high school: 1º ano | 2º ano | 3º ano
  add column if not exists expected_graduation text check (expected_graduation is null or expected_graduation ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  add column if not exists github              text,
  add column if not exists website             text,
  add column if not exists consent_estudar     boolean not null default false,
  add column if not exists consent_estudar_at  timestamptz;

-- Confirmation email delivery and resend limit (3 resends per email per hour window).
alter table day1_registrations
  add column if not exists confirmation_sent_at      timestamptz,
  add column if not exists resend_count              integer not null default 0,
  add column if not exists resend_window_started_at  timestamptz;

-- Idempotency: the browser generates submission_id once per form, so retries and
-- double clicks cannot create a second row. imported_from_fallback marks rows
-- re-imported from the fallback email by scripts/reimport-day1-fallback.ts.
alter table day1_registrations
  add column if not exists submission_id         uuid,
  add column if not exists imported_from_fallback boolean not null default false;

create unique index if not exists day1_registrations_submission_id_key
  on day1_registrations (submission_id) where submission_id is not null;

create index if not exists day1_registrations_created_at_idx on day1_registrations (created_at);
create index if not exists day1_registrations_status_idx on day1_registrations (status);
