-- The phone chooses the id, so sending the same purchase again after a dropped connection cannot save it twice.
grant insert (id) on public.purchases to authenticated;
