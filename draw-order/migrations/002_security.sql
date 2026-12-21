alter table draw_keywords
  add column if not exists access_key text not null default '';

alter table draw_keywords
  add column if not exists claim_binding text;

create unique index if not exists draw_keywords_access_key_uidx
  on draw_keywords (draw_id, access_key)
  where access_key <> '';

create table if not exists rate_limits (
  bucket_key text primary key,
  fail_count int not null default 0,
  window_start timestamptz not null default now(),
  locked_until timestamptz
);

create table if not exists create_quota (
  bucket_key text primary key,
  create_count int not null default 0,
  window_start timestamptz not null default now()
);
