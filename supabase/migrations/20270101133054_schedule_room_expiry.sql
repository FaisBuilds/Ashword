create extension if not exists pg_cron with schema pg_catalog;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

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
  return v_deleted;
end;
$$;

revoke all on function private.purge_expired_rooms() from public, anon, authenticated, service_role;

do $$
declare
  v_job_id bigint;
begin
  select jobid
    into v_job_id
    from cron.job
   where jobname = 'purge-expired-rooms';

  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;

  perform cron.schedule(
    'purge-expired-rooms',
    '* * * * *',
    'select private.purge_expired_rooms();'
  );
end;
$$;

drop policy if exists "Host or admitted members can view rooms" on public.rooms;

create policy "Host or admitted members can view rooms"
  on public.rooms
  for select
  to authenticated
  using (
    expires_at > now()
    and (
      (select auth.uid()) = host_id
      or private.is_admitted_member(id)
    )
  );
