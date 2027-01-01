create schema if not exists private;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists public.rooms (
  id text primary key,
  host_id uuid not null references auth.users(id) on delete cascade,
  locked boolean not null default false,
  open_door boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '6 hours')
);

create index if not exists rooms_host_id_idx on public.rooms (host_id);
create index if not exists rooms_expires_at_idx on public.rooms (expires_at);

create table if not exists public.members (
  room_id text not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('knocking', 'admitted')),
  public_key text not null,
  proof text not null,
  encrypted_room_key text,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index if not exists members_user_id_idx on public.members (user_id);
create index if not exists members_room_status_idx on public.members (room_id, status);

revoke all on public.rooms from public, anon;
revoke all on public.members from public, anon;
grant select, insert, update, delete on public.rooms to authenticated;
grant select, insert, update, delete on public.members to authenticated;

create or replace function private.is_admitted_member(p_room_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.members m
    join public.rooms r on r.id = m.room_id
    where m.room_id = p_room_id
      and m.user_id = (select auth.uid())
      and m.status = 'admitted'
      and r.expires_at > now()
  );
$$;

revoke all on function private.is_admitted_member(text) from public, anon, service_role;
grant execute on function private.is_admitted_member(text) to authenticated;

create or replace function private.enforce_member_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms%rowtype;
  v_admitted_count integer;
begin
  select *
    into v_room
    from public.rooms
   where id = new.room_id
     for update;

  if not found or v_room.expires_at <= now() then
    raise exception 'room_not_found' using errcode = 'P0002';
  end if;

  if new.status = 'admitted' then
    if new.user_id <> v_room.host_id then
      raise exception 'only_host_can_self_admit' using errcode = '42501';
    end if;
    return new;
  end if;

  new.encrypted_room_key := null;

  if v_room.locked then
    raise exception 'room_locked' using errcode = '42501';
  end if;

  select count(*)
    into v_admitted_count
    from public.members
   where room_id = new.room_id
     and status = 'admitted';

  if v_admitted_count >= 10 then
    raise exception 'room_full' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function private.enforce_member_insert() from public, anon, authenticated, service_role;

create trigger members_enforce_insert
  before insert on public.members
  for each row execute function private.enforce_member_insert();

create or replace function private.enforce_member_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms%rowtype;
  v_admitted_count integer;
begin
  if new.room_id <> old.room_id or new.user_id <> old.user_id then
    raise exception 'immutable_member_identity' using errcode = '42501';
  end if;

  if (new.public_key <> old.public_key or new.proof <> old.proof)
    and (select auth.uid()) <> old.user_id
  then
    raise exception 'cannot_modify_other_member_key' using errcode = '42501';
  end if;

  select *
    into v_room
    from public.rooms
   where id = new.room_id
     for update;

  if not found or v_room.expires_at <= now() then
    raise exception 'room_not_found' using errcode = 'P0002';
  end if;

  if old.status = 'knocking' and new.status = 'admitted' then
    if new.encrypted_room_key is null or length(trim(new.encrypted_room_key)) = 0 then
      raise exception 'missing_encrypted_room_key' using errcode = '22023';
    end if;

    select count(*)
      into v_admitted_count
      from public.members
     where room_id = new.room_id
       and status = 'admitted';

    if v_admitted_count >= 10 then
      raise exception 'room_full' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.enforce_member_update() from public, anon, authenticated, service_role;

create trigger members_enforce_update
  before update on public.members
  for each row execute function private.enforce_member_update();

alter table public.rooms enable row level security;
alter table public.members enable row level security;

create policy "Host or admitted members can view rooms"
  on public.rooms
  for select
  to authenticated
  using (
    (select auth.uid()) = host_id
    or private.is_admitted_member(id)
  );

create policy "Authenticated users can create their own rooms"
  on public.rooms
  for insert
  to authenticated
  with check (
    (select auth.uid()) = host_id
    and expires_at > now()
    and expires_at <= now() + interval '24 hours 5 minutes'
  );

create policy "Host can update own room"
  on public.rooms
  for update
  to authenticated
  using ((select auth.uid()) = host_id)
  with check ((select auth.uid()) = host_id);

create policy "Host can burn own room"
  on public.rooms
  for delete
  to authenticated
  using ((select auth.uid()) = host_id);

create policy "Members see own row or admitted room members"
  on public.members
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or private.is_admitted_member(room_id)
  );

create policy "Users can create own knock or host membership"
  on public.members
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and status in ('knocking', 'admitted')
  );

create policy "Admitted members can admit knocking members or resend key"
  on public.members
  for update
  to authenticated
  using (private.is_admitted_member(room_id))
  with check (
    private.is_admitted_member(room_id)
    and status = 'admitted'
  );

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

create policy "Admitted members can receive private room broadcasts"
  on realtime.messages
  for select
  to authenticated
  using (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select realtime.topic()) like 'room:%'
    and private.is_admitted_member(substring((select realtime.topic()) from 6))
  );

create policy "Admitted members can send private room broadcasts"
  on realtime.messages
  for insert
  to authenticated
  with check (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select realtime.topic()) like 'room:%'
    and private.is_admitted_member(substring((select realtime.topic()) from 6))
  );

alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.members;
