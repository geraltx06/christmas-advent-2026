-- Twelve Days: core tables, read rules and the stamp catalog.
-- Clients may only read (RLS). Every write goes through the server with the secret key.

create type stamp_family as enum ('day', 'kind', 'word', 'doodle', 'guest', 'world');
create type stamp_source as enum ('day', 'act', 'secret', 'gift', 'world', 'admin');
create type card_status  as enum ('live', 'held', 'removed', 'recalled');

create table public.profiles (
  id            uuid primary key references auth.users on delete cascade,
  display_name  text check (char_length(display_name) <= 24),   -- last From name used
  google_name   text,                                           -- private
  tz            text not null default 'UTC',
  locale        text,
  cards_sent    int  not null default 0,
  cards_opened  int  not null default 0,
  upgraded_at   timestamptz,
  banned_at     timestamptz,
  created_at    timestamptz not null default now()
);

create table public.days (
  n          smallint primary key check (n between 1 and 12),
  line       text not null,
  unlock_on  date not null,          -- local calendar date in each user's own zone
  art_path   text,                   -- null = painted placeholder
  tone       text not null
);

create table public.stamps (
  id          text primary key,      -- matches the app: 'day-1', 'kind-2', 'word-3', ...
  family      stamp_family not null,
  name        text not null,
  art_path    text,
  riddle      text,                  -- shown while locked
  day_n       smallint references public.days,
  sort        int not null,
  released_at timestamptz not null default now(),
  is_secret   boolean not null default false
);

create table public.cards (
  id             text primary key check (id ~ '^[1-9A-HJ-NP-Za-km-z]{7}$'),  -- base58, 7 chars
  sender_id      uuid not null references public.profiles on delete cascade,
  client_nonce   uuid not null,
  parent_id      text references public.cards on delete set null,
  chain_depth    smallint not null default 0,
  day_n          smallint not null references public.days,
  to_name        text not null default '' check (char_length(to_name) <= 24),
  from_name      text not null check (char_length(from_name) between 1 and 24),
  message        text not null check (char_length(message) between 1 and 220),
  polaroid_kind  text not null default 'movie' check (polaroid_kind in ('movie', 'song')),
  polaroid_title text not null default '' check (char_length(polaroid_title) <= 40),
  polaroid_by    text not null default '' check (char_length(polaroid_by) <= 30),
  polaroid_note  text not null default '' check (char_length(polaroid_note) <= 40),
  signature      jsonb,
  sender_tz      text not null,
  postmark       jsonb not null,
  status         card_status not null default 'live',
  moderation     jsonb,
  posted_at      timestamptz not null default now(),
  unique (sender_id, client_nonce)
);
create index on public.cards (sender_id, posted_at desc);
create index on public.cards (parent_id);

create table public.card_stamps (
  card_id   text references public.cards on delete cascade,
  position  smallint check (position between 0 and 2),
  stamp_id  text not null references public.stamps,
  serial    int not null,
  primary key (card_id, position)
);

create table public.deliveries (
  card_id          text references public.cards on delete cascade,
  recipient_id     uuid references public.profiles on delete cascade,
  via              text not null check (via in ('link', 'reply')),
  first_opened_at  timestamptz,
  last_opened_at   timestamptz,
  archived_at      timestamptz,
  primary key (card_id, recipient_id)
);
create index on public.deliveries (recipient_id, first_opened_at desc nulls first);

create table public.user_stamps (
  user_id          uuid references public.profiles on delete cascade,
  stamp_id         text references public.stamps,
  source           stamp_source not null,
  source_card_id   text references public.cards on delete set null,
  gifted_by_name   text,
  arrived_early    boolean not null default false,
  acquired_at      timestamptz not null default now(),
  seen_at          timestamptz,
  primary key (user_id, stamp_id)
);

create table public.reports (
  id           bigint generated always as identity primary key,
  card_id      text not null references public.cards on delete cascade,
  reporter_id  uuid not null references public.profiles on delete cascade,
  reason       text not null check (reason in ('harassment', 'sexual', 'hate', 'spam', 'other')),
  note         text check (char_length(note) <= 280),
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz,
  unique (card_id, reporter_id)
);

-- server-only: never exposed through the API
create schema private;
create table private.secret_triggers (
  id        bigint generated always as identity primary key,
  stamp_id  text not null references public.stamps,
  kind      text not null check (kind in ('word', 'doodle')),
  phrase    text,
  shape     text,
  threshold real
);
create table private.doodle_templates (
  id      bigint generated always as identity primary key,
  shape   text not null,
  points  jsonb not null
);
create table private.counters (
  key    text primary key,     -- 'serial:day-3', 'world:cards'
  value  bigint not null default 0
);
revoke all on schema private from public, anon, authenticated;

-- ---------- read rules ----------
-- Clients can read, never write. (Supabase grants everything by default; take writes back.)
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke insert, update, delete, truncate on tables from anon, authenticated;

alter table public.profiles    enable row level security;
alter table public.days        enable row level security;
alter table public.stamps      enable row level security;
alter table public.cards       enable row level security;
alter table public.card_stamps enable row level security;
alter table public.deliveries  enable row level security;
alter table public.user_stamps enable row level security;
alter table public.reports     enable row level security;   -- no policy: nobody reads it

-- a plain subquery here would make the cards and deliveries policies recurse into each other
create function public.is_card_sender(card text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cards c where c.id = card and c.sender_id = auth.uid())
$$;

create policy own_profile   on public.profiles    for select using (id = auth.uid());
create policy own_stamps    on public.user_stamps for select using (user_id = auth.uid());
create policy days_public   on public.days        for select using (true);
create policy stamps_public on public.stamps      for select using (not is_secret and released_at <= now());
create policy my_deliveries on public.deliveries  for select
  using (recipient_id = auth.uid() or public.is_card_sender(card_id));
create policy my_cards      on public.cards       for select
  using (sender_id = auth.uid()
         or exists (select 1 from public.deliveries d where d.card_id = id and d.recipient_id = auth.uid()));
create policy card_stamps_follow on public.card_stamps for select
  using (exists (select 1 from public.cards c where c.id = card_id));   -- inherits the cards rule

-- moderation scores and the idempotency key stay server-side: column grants instead of a view
revoke select on public.cards from anon, authenticated;
grant select (id, sender_id, parent_id, chain_depth, day_n, to_name, from_name, message,
              polaroid_kind, polaroid_title, polaroid_by, polaroid_note, signature,
              sender_tz, postmark, status, posted_at)
  on public.cards to authenticated;
-- google_name is private even from its owner's browser session; the API returns it when needed
revoke select on public.profiles from anon, authenticated;
grant select (id, display_name, tz, locale, cards_sent, cards_opened, upgraded_at, created_at)
  on public.profiles to authenticated;

-- The stamp book: every released stamp with whether you own it.
-- Secret stamps you have not found come back with no name or art, only their riddle.
create function public.stamp_catalog()
returns table (id text, family stamp_family, name text, art_path text, riddle text, day_n smallint,
               sort int, is_secret boolean, owned boolean, source stamp_source,
               gifted_by_name text, arrived_early boolean, acquired_at timestamptz, seen_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, s.family,
         case when s.is_secret and u.user_id is null then null else s.name end,
         case when s.is_secret and u.user_id is null then null else s.art_path end,
         s.riddle, s.day_n, s.sort, s.is_secret, u.user_id is not null,
         u.source, u.gifted_by_name, u.arrived_early, u.acquired_at, u.seen_at
  from public.stamps s
  left join public.user_stamps u on u.stamp_id = s.id and u.user_id = auth.uid()
  where s.released_at <= now()
  order by s.sort
$$;
revoke execute on function public.stamp_catalog() from public, anon;
grant execute on function public.stamp_catalog() to authenticated;
revoke execute on function public.is_card_sender(text) from public, anon;
grant execute on function public.is_card_sender(text) to authenticated;
