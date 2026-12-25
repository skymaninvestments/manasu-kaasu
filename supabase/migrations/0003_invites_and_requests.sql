-- Invite codes, family requests, and one "something changed" signal for live updates.

create table public.invites (
  code text primary key,
  family_id uuid not null references public.families (id) on delete cascade,
  role text not null check (role in ('partner', 'member')),
  expires_at timestamptz not null default now() + interval '7 days'
);
create index invites_family on public.invites (family_id);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  user_id uuid not null default auth.uid(),
  for_name text check (char_length(btrim(for_name)) between 1 and 40), -- someone without a phone
  label text not null default '' check (char_length(label) <= 60),
  said text check (char_length(said) <= 500),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 100000000),
  category text not null check (category in ('food', 'transport', 'groceries', 'shopping', 'fun', 'bills_other')),
  status text not null default 'waiting' check (status in ('waiting', 'accepted', 'rejected')),
  decided_on date, -- an accepted request adds to its basket in this month only
  created_at timestamptz not null default now(),
  check ((status = 'waiting') = (decided_on is null)),
  foreign key (family_id, user_id) references public.members (family_id, user_id) on delete cascade
);
create index requests_family on public.requests (family_id, status, decided_on);
create index requests_person on public.requests (family_id, user_id);

alter table public.invites enable row level security;
alter table public.requests enable row level security;
revoke all on public.invites, public.requests from anon, authenticated;
grant select, delete on public.invites to authenticated;
grant select, delete on public.requests to authenticated;
grant insert (id, family_id, for_name, label, said, amount, category) on public.requests to authenticated;

create policy "head sees invites" on public.invites for select to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) = 'head');
create policy "head cancels invites" on public.invites for delete to authenticated
  using (family_id = (select private.my_family()) and (select private.my_role()) = 'head');

create policy "see requests" on public.requests for select to authenticated
  using (family_id = (select private.my_family())
    and (user_id = (select auth.uid()) or (select private.my_role()) in ('head', 'partner')));
create policy "make requests" on public.requests for insert to authenticated
  with check (family_id = (select private.my_family()) and user_id = (select auth.uid()) and status = 'waiting'
    and (for_name is null or (select private.my_role()) in ('head', 'partner')));
create policy "take back a waiting request" on public.requests for delete to authenticated
  using (family_id = (select private.my_family()) and user_id = (select auth.uid()) and status = 'waiting');

-- A code works once, for seven days. 31 letters and digits that are hard to mix up, 8 long.
create function public.create_invite(invite_role text) returns text
  language plpgsql security definer set search_path = '' as
$$
declare
  letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  fresh text := '';
  i int;
begin
  if private.my_role() is distinct from 'head' then raise exception 'only_head'; end if;
  delete from public.invites where family_id = private.my_family() and expires_at < now();
  if (select count(*) from public.invites where family_id = private.my_family()) >= 10 then raise exception 'too_many'; end if;
  foreach i in array array[0, 1, 2, 3, 16, 17, 18, 19] loop
    fresh := fresh || substr(letters, 1 + get_byte(bytes, i) % 31, 1);
  end loop;
  insert into public.invites (code, family_id, role) values (fresh, private.my_family(), invite_role);
  return fresh;
end $$;

create function public.join_family(invite_code text, my_name text) returns void
  language plpgsql security definer set search_path = '' as
$$
declare used public.invites;
begin
  if (select auth.uid()) is null then raise exception 'sign_in'; end if;
  if private.my_family() is not null then raise exception 'has_family'; end if;
  delete from public.invites where code = upper(btrim(invite_code)) and expires_at > now() returning * into used;
  if used.code is null then raise exception 'bad_code'; end if;
  insert into public.members (user_id, family_id, role, display_name)
    values ((select auth.uid()), used.family_id, used.role, btrim(my_name));
end $$;

create function public.decide_request(request_id uuid, decision text) returns void
  language plpgsql security definer set search_path = '' as
$$
begin
  if private.my_role() is distinct from 'head' then raise exception 'only_head'; end if;
  update public.requests set status = decision,
    decided_on = case when decision = 'waiting' then null else (now() at time zone 'Asia/Kolkata')::date end
  where id = request_id and family_id = private.my_family();
  if not found then raise exception 'gone'; end if;
end $$;

create function public.set_role(person uuid, new_role text) returns void
  language plpgsql security definer set search_path = '' as
$$
declare fam uuid := private.my_family();
begin
  if private.my_role() is distinct from 'head' then raise exception 'only_head'; end if;
  perform 1 from public.families where id = fam for update; -- two heads cannot step down at the same moment
  update public.members set role = new_role where user_id = person and family_id = fam;
  if not found then raise exception 'gone'; end if;
  if not exists (select 1 from public.members where family_id = fam and role = 'head') then raise exception 'last_head'; end if;
end $$;

create function public.remove_member(person uuid) returns void
  language plpgsql security definer set search_path = '' as
$$
begin
  if private.my_role() is distinct from 'head' then raise exception 'only_head'; end if;
  if person = (select auth.uid()) then raise exception 'not_yourself'; end if;
  delete from public.members where user_id = person and family_id = private.my_family();
  if not found then raise exception 'gone'; end if;
end $$;

-- Totals only, so a Member sees the true size of each basket without seeing who asked for what.
create function public.month_accepted(month_start date) returns table (category text, total numeric)
  language sql stable security definer set search_path = '' as
$$
  select r.category, sum(r.amount) from public.requests r
  where r.family_id = private.my_family() and r.status = 'accepted'
    and r.decided_on >= date_trunc('month', month_start)::date
    and r.decided_on < (date_trunc('month', month_start) + interval '1 month')::date
  group by r.category
$$;

revoke all on function public.create_invite(text), public.join_family(text, text), public.decide_request(uuid, text),
  public.set_role(uuid, text), public.remove_member(uuid), public.month_accepted(date) from public, anon;
grant execute on function public.create_invite(text), public.join_family(text, text), public.decide_request(uuid, text),
  public.set_role(uuid, text), public.remove_member(uuid), public.month_accepted(date) to authenticated;

-- Live updates: phones listen only to this time stamp, then ask again for what they are allowed to see.
alter table public.families add column changed_at timestamptz not null default now();
create function private.touch_family() returns trigger
  language plpgsql security definer set search_path = '' as
$$
begin
  update public.families set changed_at = clock_timestamp() where id = coalesce(new.family_id, old.family_id);
  return null;
end $$;
revoke all on function private.touch_family() from public, anon, authenticated;
create trigger touch after insert or update or delete on public.members for each row execute function private.touch_family();
create trigger touch after insert or update or delete on public.plans for each row execute function private.touch_family();
create trigger touch after insert or update or delete on public.income for each row execute function private.touch_family();
create trigger touch after insert or update or delete on public.baskets for each row execute function private.touch_family();
create trigger touch after insert or update or delete on public.bills for each row execute function private.touch_family();
create trigger touch after insert or update or delete on public.purchases for each row execute function private.touch_family();
create trigger touch after insert or update or delete on public.requests for each row execute function private.touch_family();
alter publication supabase_realtime add table public.families;
