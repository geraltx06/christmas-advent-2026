-- Everything a visitor does that changes data, each in one transaction.
-- Called only by the server (api/*) with the secret key, after it has checked who the visitor is.

-- each stamp you own has its own number: "No. 12" of that stamp
alter table public.user_stamps add column serial int;

create function private.stamp_serial() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update private.counters set value = value + 1 where key = 'serial:' || new.stamp_id returning value into new.serial;
  return new;
end $$;
create trigger stamp_serial before insert on public.user_stamps
  for each row execute function private.stamp_serial();

-- a zone Postgres doesn't know falls back to UTC
create function private.safe_tz(tz text) returns text
language sql stable set search_path = '' as $$
  select coalesce((select name from pg_catalog.pg_timezone_names where name = tz), 'UTC')
$$;

-- is day n open for someone in this zone? (preview opens every day, for testing)
create function private.day_open(n smallint, tz text, preview boolean) returns boolean
language sql stable set search_path = '' as $$
  select preview or exists (select 1 from public.days d
    where d.n = day_open.n and d.unlock_on <= (now() at time zone private.safe_tz(tz))::date)
$$;

-- gives a user stamps they don't have yet (no gaps in serials: skip what they own first)
create function private.give(uid uuid, ids text[], src public.stamp_source,
                             card text default null, by_name text default null, early boolean default false)
returns text[] language plpgsql security definer set search_path = '' as $$
declare fresh text[];
begin
  select coalesce(array_agg(i), '{}') into fresh
  from unnest(ids) as i
  where exists (select 1 from public.stamps s where s.id = i)
    and not exists (select 1 from public.user_stamps u where u.user_id = uid and u.stamp_id = i);
  insert into public.user_stamps (user_id, stamp_id, source, source_card_id, gifted_by_name, arrived_early)
  select uid, i, src, card, by_name, early from unnest(fresh) as i
  on conflict do nothing;
  return fresh;
end $$;

-- the stamp book and the pigeonholes, as the app wants them
create function private.my_things(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'stamps', (select coalesce(jsonb_object_agg(u.stamp_id, jsonb_build_object(
                 'at', u.acquired_at, 'serial', u.serial, 'source', u.source,
                 'from', u.gifted_by_name, 'early', u.arrived_early)), '{}')
               from public.user_stamps u where u.user_id = uid),
    'mail', (select coalesce(jsonb_agg(m order by m->>'at' desc), '[]') from (
               select jsonb_build_object('id', c.id, 'd', c.day_n, 'from', c.from_name,
                                         'at', coalesce(d.first_opened_at, c.posted_at)) as m
               from public.deliveries d join public.cards c on c.id = d.card_id
               where d.recipient_id = uid and c.status = 'live' and d.archived_at is null
               order by coalesce(d.first_opened_at, c.posted_at) desc limit 48) x)
  )
$$;

-- every app start: remember the visitor's zone, hand out the day stamps that are open for them
create function public.touch_me(uid uuid, tz text, preview boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare z text := private.safe_tz(tz);
begin
  insert into public.profiles (id, tz) values (uid, z) on conflict (id) do update set tz = z;
  perform private.give(uid, array(
    select s.id from public.stamps s where s.family = 'day' and private.day_open(s.day_n, z, preview)), 'day');
  return private.my_things(uid);
end $$;

-- post a card. p: {nonce, id, day, to, from, message, stamps[], parentId, tz, postmark, status, moderation}
-- norm: the card's words, lower-cased with punctuation as spaces, for the secret words
create function public.post_card(uid uuid, p jsonb, norm text, preview boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  z text := private.safe_tz(p->>'tz');
  existing text;
  parent public.cards;
  day smallint := (p->>'day')::smallint;
  msg text := p->>'message';
  earned text[] := array['kind-1'];
  fresh text[];
  placed text[];
  sid text;
  i int := 0;
begin
  insert into public.profiles (id, tz) values (uid, z) on conflict (id) do nothing;
  if (select banned_at from public.profiles where id = uid) is not null then raise exception 'banned'; end if;

  -- the same card sent twice (a retry after a dropped connection) is the same card
  select id into existing from public.cards where sender_id = uid and client_nonce = (p->>'nonce')::uuid;
  if existing is not null then
    return private.my_things(uid) || jsonb_build_object('id', existing, 'earned', '[]'::jsonb, 'again', true);
  end if;

  -- ponytail: per-user limits only; add per-IP limits (Upstash) if scripts start minting accounts
  if (select count(*) from public.cards where sender_id = uid and posted_at > now() - interval '1 hour') >= 10
     or (select count(*) from public.cards where sender_id = uid and posted_at > now() - interval '1 day') >= 40
  then raise exception 'rate_limited'; end if;

  if not private.day_open(day, z, preview) then raise exception 'day_locked'; end if;

  if p->>'parentId' is not null then
    select * into parent from public.cards where id = p->>'parentId' and status = 'live';
    if parent.id is not null then earned := array_append(earned, 'kind-2'); end if;
  end if;

  -- kind acts
  if char_length(msg) >= 80 then earned := array_append(earned, 'kind-5'); end if;
  if trim(p->>'to') <> '' and (select count(*) from public.cards
      where sender_id = uid and lower(trim(to_name)) = lower(trim(p->>'to'))) >= 2 then
    earned := array_append(earned, 'kind-3');
  end if;
  if (select count(distinct day_n) from public.cards where sender_id = uid and day_n <> day) >= 11 then
    earned := array_append(earned, 'kind-6');
  end if;
  -- secret words: a whole-word match, or the same letters run together ("snowday", "snow-day")
  earned := earned || array(
    select t.stamp_id from private.secret_triggers t
    where t.kind = 'word' and (
      position(' ' || t.phrase || ' ' in ' ' || norm || ' ') > 0
      or (position(' ' in t.phrase) > 0 and position(replace(t.phrase, ' ', '') in replace(norm, ' ', '')) > 0)));

  -- stamps on the card must be yours, or earned by this very card
  placed := array(select jsonb_array_elements_text(p->'stamps'));
  if cardinality(placed) < 1 or cardinality(placed) > 3 then raise exception 'validation_failed'; end if;
  foreach sid in array placed loop
    if not (sid = any(earned)) and not exists (
      select 1 from public.user_stamps where user_id = uid and stamp_id = sid) then
      raise exception 'stamp_not_owned';
    end if;
  end loop;

  fresh := private.give(uid, array(select e from unnest(earned) e where e like 'kind-%'), 'act')
        || private.give(uid, array(select e from unnest(earned) e where e like 'word-%'), 'secret');

  -- a secret this card found rides along on it when there's room, so it spreads
  foreach sid in array fresh loop
    if sid like 'word-%' and cardinality(placed) < 3 and not (sid = any(placed)) then placed := placed || sid; end if;
  end loop;

  insert into public.cards (id, sender_id, client_nonce, parent_id, chain_depth, day_n, to_name, from_name, message,
                            sender_tz, postmark, status, moderation)
  values (p->>'id', uid, (p->>'nonce')::uuid, parent.id, coalesce(parent.chain_depth + 1, 0), day,
          coalesce(p->>'to', ''), p->>'from', msg, z, p->'postmark',
          coalesce((p->>'status')::public.card_status, 'live'), p->'moderation');

  foreach sid in array placed loop
    insert into public.card_stamps (card_id, position, stamp_id, serial)
    values (p->>'id', i, sid, coalesce((select serial from public.user_stamps where user_id = uid and stamp_id = sid), 0));
    i := i + 1;
  end loop;

  -- a reply lands straight in the original sender's pigeonholes
  if parent.id is not null and parent.sender_id <> uid then
    insert into public.deliveries (card_id, recipient_id, via) values (p->>'id', parent.sender_id, 'reply')
    on conflict do nothing;
  end if;

  update public.profiles set cards_sent = cards_sent + 1, display_name = left(p->>'from', 24) where id = uid;
  update private.counters set value = value + 1 where key = 'world:cards';

  return private.my_things(uid) || jsonb_build_object('id', p->>'id', 'earned', to_jsonb(fresh), 'placed', to_jsonb(placed));
end $$;

-- someone opened a card: file it in their pigeonholes and copy its stamps into their book
create function public.open_card(uid uuid, cid text, tz text, preview boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  z text := private.safe_tz(tz);
  c public.cards;
  first boolean;
  gifts text[] := '{}';
  early text[];
begin
  select * into c from public.cards where id = cid and status = 'live';
  if c.id is null then raise exception 'card_not_found'; end if;
  if c.sender_id = uid then return private.my_things(uid) || '{"own": true, "gifts": []}'::jsonb; end if;

  insert into public.profiles (id, tz) values (uid, z) on conflict (id) do nothing;
  first := not exists (select 1 from public.deliveries where card_id = cid and recipient_id = uid);
  insert into public.deliveries (card_id, recipient_id, via, first_opened_at, last_opened_at)
  values (cid, uid, 'link', now(), now())
  on conflict (card_id, recipient_id) do update
    set last_opened_at = now(), first_opened_at = coalesce(public.deliveries.first_opened_at, now());

  -- day stamps from a sender whose day has already begun arrive "early"
  early := array(select cs.stamp_id from public.card_stamps cs join public.stamps s on s.id = cs.stamp_id
                 where cs.card_id = cid and s.family = 'day' and not private.day_open(s.day_n, z, preview));
  gifts := private.give(uid, early, 'gift', cid, c.from_name, true)
        || private.give(uid, array(select stamp_id from public.card_stamps where card_id = cid), 'gift', cid, c.from_name);

  if first then
    update public.profiles set cards_opened = cards_opened + 1 where id = c.sender_id;
    -- "Far away": the sender's card reached someone at least 3 hours apart
    if abs(extract(epoch from (select utc_offset from pg_catalog.pg_timezone_names where name = c.sender_tz))
         - extract(epoch from (select utc_offset from pg_catalog.pg_timezone_names where name = z))) >= 3 * 3600 then
      perform private.give(c.sender_id, array['kind-4'], 'act');
    end if;
  end if;

  return private.my_things(uid) || jsonb_build_object('first', first, 'gifts', to_jsonb(gifts), 'from', c.from_name);
end $$;

-- the sender takes a card back: its link then says so
create function public.recall_card(uid uuid, cid text) returns boolean
language sql security definer set search_path = '' as $$
  update public.cards set status = 'recalled' where id = cid and sender_id = uid and status <> 'removed'
  returning true
$$;

-- only the server may call these
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.stamp_catalog(), public.is_card_sender(text) to authenticated;
grant execute on function public.touch_me(uuid, text, boolean), public.post_card(uuid, jsonb, text, boolean),
                          public.open_card(uuid, text, text, boolean), public.recall_card(uuid, text) to service_role;
