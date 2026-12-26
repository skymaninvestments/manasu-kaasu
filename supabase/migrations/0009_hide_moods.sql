-- Step 2 of 2: nobody can read the mood column directly, not even the head. Run it once the app reads moods with my_moods().
-- A new column on purchases now needs its own "grant select".
revoke select on public.purchases from authenticated;
grant select (id, family_id, user_id, label, amount, category, spent_on, bill_id, created_at, lender_id, next_statement, account_id) on public.purchases to authenticated;
