create table if not exists draws (
  id text primary key,
  code text not null unique,
  size int not null check (size >= 2 and size <= 80),
  host_token text not null,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists draw_keywords (
  draw_id text not null references draws (id) on delete cascade,
  keyword_key text not null,
  keyword_label text not null,
  sort_order int not null default 0,
  number int,
  drawn_at timestamptz,
  access_key text not null default '',
  claim_binding text,
  primary key (draw_id, keyword_key)
);

create unique index if not exists draw_keywords_number_uidx
  on draw_keywords (draw_id, number)
  where number is not null;

create index if not exists draw_keywords_draw_id_idx on draw_keywords (draw_id);
