-- Sync for MSA Muscle. Each person's books, words and settings are rows that only they can read or change.
-- Run it once on a project that has no such table yet.

create table public.items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  -- the same names as on the device, such as word:…, book:…, part:…:0
  key text not null check (length(key) between 3 and 400),
  -- zipped JSON in base64, or nothing when it was removed
  data text check (octet_length(data) <= 8000000),
  size integer generated always as (coalesce(octet_length(data), 0)) stored,
  -- counts up with every change, so that a device can ask for what is new
  rev bigint not null,
  primary key (user_id, key)
);
create unique index items_rev on public.items (user_id, rev);
create sequence public.items_rev_seq;

alter table public.items enable row level security;
create policy "read your own" on public.items for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.items from anon, authenticated;
revoke all on sequence public.items_rev_seq from anon, authenticated;
grant select on public.items to authenticated;

-- A function, because a long list of names doesn't fit in an address.
create function public.get_items(keys text[]) returns table (item_key text, item_rev bigint, item_data text)
language sql stable security invoker set search_path = '' as $$
  select i.key, i.rev, i.data from public.items i where i.user_id = (select auth.uid()) and i.key = any(keys);
$$;

-- Changes go through here. Each says which version it was made from, and one made from an old version is refused,
-- so that the device can first merge what another device did. Answers with the new version of each, or null.
create function public.push_items(changes jsonb) returns table (item_key text, new_rev bigint)
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  c record;
  now_rev bigint;
begin
  if me is null then raise exception 'not signed in'; end if;
  if jsonb_typeof(changes) <> 'array' or jsonb_array_length(changes) > 500 then raise exception 'bad request'; end if;
  -- one at a time for each person, so that versions become visible in their order
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(me::text, 0));
  for c in select x.key, x.data, x.was from pg_catalog.jsonb_to_recordset(changes) as x(key text, data text, was bigint) loop
    select i.rev into now_rev from public.items i where i.user_id = me and i.key = c.key;
    item_key := c.key;
    if coalesce(now_rev, 0) <> coalesce(c.was, 0) then
      new_rev := null;
    else
      new_rev := pg_catalog.nextval('public.items_rev_seq');
      insert into public.items as i (user_id, key, data, rev) values (me, c.key, c.data, new_rev)
        on conflict (user_id, key) do update set data = excluded.data, rev = excluded.rev;
    end if;
    return next;
  end loop;
  -- the free plan holds 500 MB for everybody together
  if (select sum(i.size) from public.items i where i.user_id = me) > 100000000 then raise exception 'full'; end if;
end $$;

-- Deletes the account with everything in it.
create function public.delete_me() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;

revoke all on function public.get_items(text[]), public.push_items(jsonb), public.delete_me() from public, anon;
grant execute on function public.get_items(text[]), public.push_items(jsonb), public.delete_me() to authenticated;
