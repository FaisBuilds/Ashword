create table if not exists private.rate_limits (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  action text not null check (action in ('create_room', 'knock')),
  created_at timestamptz not null default now()
);

create index if not exists rate_limits_user_action_created_idx
  on private.rate_limits (user_id, action, created_at desc);

revoke all on table private.rate_limits from public, anon, authenticated, service_role;

create or replace function private.enforce_room_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recent integer;
begin
  select count(*)
    into v_recent
    from private.rate_limits
   where user_id = new.host_id
     and action = 'create_room'
     and created_at > now() - interval '10 minutes';

  if v_recent >= 10 then
    raise exception 'rate_limit_exceeded' using errcode = '42501';
  end if;

  insert into private.rate_limits (user_id, action)
  values (new.host_id, 'create_room');

  return new;
end;
$$;

revoke all on function private.enforce_room_rate_limit() from public, anon, authenticated, service_role;

drop trigger if exists rooms_enforce_rate_limit on public.rooms;

create trigger rooms_enforce_rate_limit
  before insert on public.rooms
  for each row execute function private.enforce_room_rate_limit();

create or replace function private.enforce_member_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms%rowtype;
  v_admitted_count integer;
  v_recent_knocks integer;
begin
  if new.status = 'knocking' and coalesce(current_setting('app.in_knock_rpc', true), '') <> '1' then
    select count(*)
      into v_recent_knocks
      from private.rate_limits
     where user_id = new.user_id
       and action = 'knock'
       and created_at > now() - interval '10 minutes';

    if v_recent_knocks >= 20 then
      raise exception 'rate_limit_exceeded' using errcode = '42501';
    end if;

    insert into private.rate_limits (user_id, action)
    values (new.user_id, 'knock');
  end if;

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

create or replace function public.knock_room(
  p_room_id text,
  p_public_key text,
  p_proof text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_recent_knocks integer;
  v_room public.rooms%rowtype;
  v_admitted_count integer;
begin
  if v_uid is null then
    return 'unauthorized';
  end if;

  select count(*)
    into v_recent_knocks
    from private.rate_limits
   where user_id = v_uid
     and action = 'knock'
     and created_at > now() - interval '10 minutes';

  if v_recent_knocks >= 20 then
    return 'rate_limited';
  end if;

  insert into private.rate_limits (user_id, action)
  values (v_uid, 'knock');

  select *
    into v_room
    from public.rooms
   where id = p_room_id
     for update;

  if not found or v_room.expires_at <= now() then
    return 'room_not_found';
  end if;

  if v_room.locked then
    return 'room_locked';
  end if;

  select count(*)
    into v_admitted_count
    from public.members
   where room_id = p_room_id
     and status = 'admitted';

  if v_admitted_count >= 10 then
    return 'room_full';
  end if;

  delete from public.members
   where room_id = p_room_id
     and user_id = v_uid
     and status = 'knocking';

  perform set_config('app.in_knock_rpc', '1', true);

  insert into public.members (room_id, user_id, status, public_key, proof, encrypted_room_key)
  values (p_room_id, v_uid, 'knocking', p_public_key, p_proof, null);

  return 'ok';
end;
$$;

revoke all on function public.knock_room(text, text, text) from public, anon, service_role;
grant execute on function public.knock_room(text, text, text) to authenticated;

create or replace function private.purge_expired_rooms()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  delete from public.rooms
   where expires_at <= now();

  get diagnostics v_deleted = row_count;

  delete from private.rate_limits
   where created_at < now() - interval '1 hour';

  return v_deleted;
end;
$$;

revoke all on function private.purge_expired_rooms() from public, anon, authenticated, service_role;
