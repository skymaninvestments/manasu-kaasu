-- A family wallet is for five people at most. The database decides, so no screen can get around it.

create or replace function public.create_invite(invite_role text) returns text
  language plpgsql security definer set search_path = '' as
$$
declare
  letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  fam uuid := private.my_family();
  fresh text := '';
  i int;
begin
  if private.my_role() is distinct from 'head' then raise exception 'only_head'; end if;
  perform 1 from public.families where id = fam for update;
  delete from public.invites where family_id = fam and expires_at < now();
  -- An unused code keeps a place.
  if (select count(*) from public.members where family_id = fam) + (select count(*) from public.invites where family_id = fam) >= 5 then raise exception 'full'; end if;
  foreach i in array array[0, 1, 2, 3, 16, 17, 18, 19] loop
    fresh := fresh || substr(letters, 1 + get_byte(bytes, i) % 31, 1);
  end loop;
  insert into public.invites (code, family_id, role) values (fresh, fam, invite_role);
  return fresh;
end $$;

create or replace function public.join_family(invite_code text, my_name text) returns void
  language plpgsql security definer set search_path = '' as
$$
declare used public.invites;
begin
  if (select auth.uid()) is null then raise exception 'sign_in'; end if;
  if private.my_family() is not null then raise exception 'has_family'; end if;
  delete from public.invites where code = upper(btrim(invite_code)) and expires_at > now() returning * into used;
  if used.code is null then raise exception 'bad_code'; end if;
  perform 1 from public.families where id = used.family_id for update; -- two people cannot take the last place at the same moment
  if (select count(*) from public.members where family_id = used.family_id) >= 5 then raise exception 'family_full'; end if; -- the code is kept, because everything here is undone
  insert into public.members (user_id, family_id, role, display_name)
    values ((select auth.uid()), used.family_id, used.role, btrim(my_name));
end $$;
