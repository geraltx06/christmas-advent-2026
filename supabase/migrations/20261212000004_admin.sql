-- What the admin page needs: credits on stamps, guest stamps that arrive on a day, and a way for the
-- server to manage secret words (they live in the private schema, out of every browser's reach).

alter table public.stamps add column artist text check (char_length(artist) <= 60),
                          add column note   text check (char_length(note) <= 240);

-- same as before, plus: a guest stamp with a day_n is handed out from that day on, like a day stamp
create or replace function public.touch_me(uid uuid, tz text, preview boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare z text := private.safe_tz(tz);
begin
  insert into public.profiles (id, tz) values (uid, z) on conflict (id) do update set tz = z;
  perform private.give(uid, array(
    select s.id from public.stamps s where s.family = 'day' and private.day_open(s.day_n, z, preview)), 'day');
  perform private.give(uid, array(
    select s.id from public.stamps s
    where s.family = 'guest' and s.day_n is not null and private.day_open(s.day_n, z, preview)), 'admin');
  return private.my_things(uid);
end $$;

create function public.admin_secrets() returns table (id bigint, stamp_id text, phrase text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.stamp_id, t.phrase from private.secret_triggers t where t.kind = 'word' order by t.stamp_id, t.id
$$;
create function public.admin_add_secret(sid text, words text) returns void
language sql security definer set search_path = '' as $$
  insert into private.secret_triggers (stamp_id, kind, phrase)
  select s.id, 'word', words from public.stamps s
  where s.id = sid and s.family = 'word'
    and not exists (select 1 from private.secret_triggers t where t.stamp_id = sid and t.phrase = words)
$$;
create function public.admin_drop_secret(tid bigint) returns void
language sql security definer set search_path = '' as $$
  delete from private.secret_triggers where id = tid
$$;
revoke execute on function public.admin_secrets(), public.admin_add_secret(text, text), public.admin_drop_secret(bigint)
  from public, anon, authenticated;
grant execute on function public.admin_secrets(), public.admin_add_secret(text, text), public.admin_drop_secret(bigint)
  to service_role;
