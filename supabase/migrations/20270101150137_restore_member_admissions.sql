drop policy if exists "Members see own row, host sees room, admitted see admitted" on public.members;
create policy "Members see own row or admitted room members"
  on public.members
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or private.is_admitted_member(room_id)
  );

drop policy if exists "Only host can admit knocking members" on public.members;
create policy "Admitted members can admit knocking members or resend key"
  on public.members
  for update
  to authenticated
  using (private.is_admitted_member(room_id))
  with check (
    private.is_admitted_member(room_id)
    and status = 'admitted'
  );

drop policy if exists "Members can leave or host can reject knocks" on public.members;
create policy "Members can leave or admitted members can reject knocks"
  on public.members
  for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    or (
      status = 'knocking'
      and private.is_admitted_member(room_id)
    )
  );

drop function if exists private.is_room_host(text);
