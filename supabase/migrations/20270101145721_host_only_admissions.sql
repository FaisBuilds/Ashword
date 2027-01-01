create or replace function private.is_room_host(p_room_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.rooms r
    where r.id = p_room_id
      and r.host_id = (select auth.uid())
      and r.expires_at > now()
  );
$$;

revoke all on function private.is_room_host(text) from public, anon, service_role;
grant execute on function private.is_room_host(text) to authenticated;

drop policy if exists "Members see own row or admitted room members" on public.members;
create policy "Members see own row, host sees room, admitted see admitted"
  on public.members
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or private.is_room_host(room_id)
    or (
      status = 'admitted'
      and private.is_admitted_member(room_id)
    )
  );

drop policy if exists "Admitted members can admit knocking members or resend key" on public.members;
create policy "Only host can admit knocking members"
  on public.members
  for update
  to authenticated
  using (private.is_room_host(room_id))
  with check (
    private.is_room_host(room_id)
    and status = 'admitted'
  );

drop policy if exists "Members can leave or admitted members can reject knocks" on public.members;
create policy "Members can leave or host can reject knocks"
  on public.members
  for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    or (
      status = 'knocking'
      and private.is_room_host(room_id)
    )
  );
