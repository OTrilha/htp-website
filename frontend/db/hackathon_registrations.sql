-- Day 2 hackathon registrations (team code model).
-- Run once against the Neon database (DATABASE_URL). Do not run automatically.

create table if not exists hackathon_teams (
  id                      uuid primary key default gen_random_uuid(),
  code                    text        not null unique, -- format HTP-XXXX (no 0/O/1/I)
  video_url               text        not null,        -- YouTube (unlisted), canonical https://www.youtube.com/watch?v=<id>
  leader_registration_id  uuid,
  created_at              timestamptz not null default now(),

  constraint hackathon_teams_code_format check (code ~ '^HTP-[A-HJ-NP-Z2-9]{4}$')
);

create table if not exists hackathon_registrations (
  id                          uuid primary key default gen_random_uuid(),
  email                       text        not null unique, -- stored lowercased and trimmed
  role                        text        not null check (role in ('leader', 'member', 'solo')),
  team_id                     uuid        references hackathon_teams(id),

  -- Personal & contact
  name                        text        not null,
  birth_date                  date        not null,
  phone                       text        not null,
  city                        text        not null,
  state                       text        not null check (state ~ '^[A-Z]{2}$'),
  cpf                         text        not null check (cpf ~ '^[0-9]{11}$'),
  birth_state                 text        not null check (birth_state ~ '^[A-Z]{2}$'),

  -- Education & profile
  education_level             text        not null, -- high_school | technical | undergrad | graduate | graduated
  institution                 text,
  course                      text,                        -- null for high school
  current_period              text,                        -- high school: 1º ano | 2º ano | 3º ano
  expected_graduation         text        check (expected_graduation is null or expected_graduation ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  shirt_size                  text        not null check (shirt_size in ('pp', 'p', 'm', 'g', 'gg', 'xgg')),
  github                      text,
  linkedin                    text,
  website                     text,

  -- Selection questions
  pitch                       text        not null,
  achievement_1               text        not null,
  achievement_2               text        not null,
  top_project                 text        not null,
  top_project_role            text        not null,
  top_project_link            text,
  extra_answer                text,

  -- Status & metadata
  locale                      text        not null default 'pt',
  status                      text        not null default 'pending'
                              check (status in ('pending', 'approved', 'waitlist', 'declined')),
  created_at                  timestamptz not null default now(),

  -- Consents (LGPD)
  consent_privacy_version     text        not null,
  consent_privacy_at          timestamptz not null,
  consent_sponsors            boolean     not null default false,
  consent_sponsors_at         timestamptz,
  consent_estudar             boolean     not null default false,
  consent_estudar_at          timestamptz,

  -- Email delivery & resend limit (3 resends per email per hour window)
  confirmation_sent_at        timestamptz,
  resend_count                integer     not null default 0,
  resend_window_started_at    timestamptz,

  -- Idempotency & contingency re-import
  submission_id               uuid,
  imported_from_fallback      boolean     not null default false,
  user_agent                  text,

  constraint hackathon_registrations_team_role check (
    (role = 'solo' and team_id is null)
    or (role in ('leader', 'member') and team_id is not null)
  )
);

-- Link leader_registration_id back to hackathon_registrations if not already constrained.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'hackathon_teams_leader_fk'
  ) then
    alter table hackathon_teams
      add constraint hackathon_teams_leader_fk
      foreign key (leader_registration_id)
      references hackathon_registrations(id)
      deferrable initially deferred;
  end if;
end $$;

create unique index if not exists hackathon_registrations_submission_id_key
  on hackathon_registrations (submission_id) where submission_id is not null;

create index if not exists hackathon_registrations_team_id_idx on hackathon_registrations (team_id);
create index if not exists hackathon_registrations_role_idx on hackathon_registrations (role);
create index if not exists hackathon_registrations_status_idx on hackathon_registrations (status);
create index if not exists hackathon_registrations_created_at_idx on hackathon_registrations (created_at);
