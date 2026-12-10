create table if not exists draws (
  id text primary key,
  code text not null unique,
  size int not null check (size >= 2 and size <= 200),
  host_token text not null,
  created_at timestamptz not null default now()
);

create table if not exists draw_entries (
  draw_id text not null references draws (id),
  keyword_key text not null,
  keyword_label text not null,
  number int not null,
  drawn_at timestamptz not null default now(),
  primary key (draw_id, keyword_key),
  unique (draw_id, number)
);

create index if not exists draw_entries_draw_id_idx on draw_entries (draw_id);
