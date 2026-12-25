-- People can delete their own account, and a head can delete the family with everything in it. Neither can be undone.

create function public.delete_account() returns void
  language plpgsql security definer set search_path = '' as
$$
declare
  me uuid := (select auth.uid());
  fam uuid := private.my_family();
begin
  if me is null then raise exception 'sign_in'; end if;
  if fam is not null then
    perform 1 from public.families where id = fam for update; -- two heads cannot leave at the same moment
    if private.my_role() = 'head' and not exists (select 1 from public.members where family_id = fam and role = 'head' and user_id <> me) then
      if exists (select 1 from public.members where family_id = fam and user_id <> me) then raise exception 'last_head'; end if;
      delete from public.purchases where family_id = fam; -- first, because cards and accounts refuse to go while in use
      delete from public.families where id = fam;
    end if;
  end if;
  delete from auth.users where id = me; -- the member row, and what they entered, go with it
end $$;

-- Everyone's login stays, so each person can start or join another family, or delete their own account.
create function public.delete_family() returns void
  language plpgsql security definer set search_path = '' as
$$
declare fam uuid := private.my_family();
begin
  if fam is null or private.my_role() is distinct from 'head' then raise exception 'only_head'; end if;
  delete from public.purchases where family_id = fam;
  delete from public.families where id = fam;
end $$;

revoke all on function public.delete_account(), public.delete_family() from public, anon;
grant execute on function public.delete_account(), public.delete_family() to authenticated;
