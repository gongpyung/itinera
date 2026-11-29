create table if not exists trips (
  id text primary key,
  title text not null,
  destination text not null default '',
  theme text not null default 'airbnb',
  data jsonb not null,
  visited jsonb not null default '[]'::jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists trip_revisions (
  id bigint generated always as identity primary key,
  trip_id text not null references trips(id) on delete cascade,
  version integer not null,
  label text not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_trip_revisions_trip on trip_revisions(trip_id, id desc);

create table if not exists chat_messages (
  id text primary key,
  trip_id text not null references trips(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  steps jsonb not null default '[]'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  places jsonb not null default '[]'::jsonb,
  clarification jsonb,
  proposal jsonb,
  warnings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_chat_messages_trip on chat_messages(trip_id, created_at asc);

create table if not exists share_links (
  token text primary key,
  trip_id text not null references trips(id) on delete cascade,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_share_links_trip on share_links(trip_id);

alter table trips enable row level security;
alter table trip_revisions enable row level security;
alter table chat_messages enable row level security;
alter table share_links enable row level security;
