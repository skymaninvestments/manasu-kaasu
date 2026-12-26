-- A mood belongs to the person who felt it. Step 1 of 2: their own way to read it, and nobody else can change it.
-- Safe while an older copy of the app is still open.
create function public.my_moods(month_start date) returns table (id uuid, feeling text)
  language sql stable security definer set search_path = '' as
$$
  select p.id, p.feeling from public.purchases p
  where p.family_id = private.my_family() and p.user_id = (select auth.uid()) and p.feeling is not null
    and p.spent_on >= date_trunc('month', month_start)::date
    and p.spent_on < (date_trunc('month', month_start) + interval '1 month')::date;
$$;
revoke all on function public.my_moods(date) from public, anon;
grant execute on function public.my_moods(date) to authenticated;

-- The head may correct someone's purchase. Its mood stays as that person left it.
create function private.keep_mood() returns trigger language plpgsql set search_path = '' as
$$
begin
  if old.user_id is distinct from (select auth.uid()) then new.feeling := old.feeling; end if;
  return new;
end
$$;
create trigger keep_mood before update of feeling on public.purchases for each row execute function private.keep_mood();
revoke all on function private.keep_mood() from public, anon, authenticated;
