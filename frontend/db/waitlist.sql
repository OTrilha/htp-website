create table if not exists waitlist (
  id                uuid primary key default gen_random_uuid(),
  email             text        not null unique,
  created_at        timestamptz not null default now(),
  source            text,
  consent_at        timestamptz not null,
  consent_version   text        not null,
  unsubscribed_at   timestamptz,
  bounced_at        timestamptz,
  suppressed_reason text,
  user_agent        text
);

create index if not exists waitlist_created_at_idx on waitlist (created_at desc);
