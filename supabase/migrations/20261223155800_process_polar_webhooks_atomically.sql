create or replace function public.process_polar_webhook_event(
  p_event_id text,
  p_event_type text,
  p_payload jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_data jsonb := coalesce(p_payload -> 'data', '{}'::jsonb);
  v_customer jsonb := coalesce(p_payload -> 'data' -> 'customer', '{}'::jsonb);
  v_product jsonb := coalesce(p_payload -> 'data' -> 'product', '{}'::jsonb);
  v_customer_id text;
  v_product_id text;
  v_user_id uuid;
  v_user_id_text text;
begin
  insert into public.polar_webhook_events (
    event_id,
    event_type,
    payload,
    processed_at
  )
  values (
    p_event_id,
    p_event_type,
    p_payload,
    now()
  )
  on conflict (event_id) do nothing;

  if not found then
    return false;
  end if;

  if p_event_type like 'product.%' then
    if v_data ->> 'id' is not null then
      insert into public.polar_products (
        id,
        name,
        description,
        active,
        recurring_interval,
        metadata,
        prices,
        created_at,
        updated_at
      )
      values (
        v_data ->> 'id',
        coalesce(v_data ->> 'name', 'Polar product'),
        v_data ->> 'description',
        not coalesce((v_data ->> 'is_archived')::boolean, false),
        v_data ->> 'recurring_interval',
        coalesce(v_data -> 'metadata', '{}'::jsonb),
        coalesce(v_data -> 'prices', '[]'::jsonb),
        coalesce((v_data ->> 'created_at')::timestamptz, now()),
        coalesce((v_data ->> 'modified_at')::timestamptz, now())
      )
      on conflict (id) do update set
        name = excluded.name,
        description = excluded.description,
        active = excluded.active,
        recurring_interval = excluded.recurring_interval,
        metadata = excluded.metadata,
        prices = excluded.prices,
        updated_at = excluded.updated_at;
    end if;
  elsif p_event_type like 'customer.%' then
    v_customer_id := v_data ->> 'id';
    v_user_id_text := coalesce(
      v_data -> 'metadata' ->> 'userId',
      v_data -> 'metadata' ->> 'user_id',
      v_data ->> 'external_id'
    );

    if v_user_id_text is not null then
      begin
        v_user_id := v_user_id_text::uuid;
      exception when invalid_text_representation then
        v_user_id := null;
      end;
    end if;

    if v_user_id is not null
      and v_customer_id is not null
      and exists (select 1 from public.users where id = v_user_id)
    then
      insert into public.polar_customers (
        user_id,
        polar_customer_id,
        email,
        metadata
      )
      values (
        v_user_id,
        v_customer_id,
        v_data ->> 'email',
        coalesce(v_data -> 'metadata', '{}'::jsonb)
      )
      on conflict (polar_customer_id) do update set
        user_id = excluded.user_id,
        email = excluded.email,
        metadata = excluded.metadata,
        updated_at = now();
    end if;
  elsif p_event_type like 'subscription.%' then
    v_customer_id := coalesce(v_data ->> 'customer_id', v_customer ->> 'id');
    v_product_id := coalesce(v_data ->> 'product_id', v_product ->> 'id');
    v_user_id_text := coalesce(
      v_data -> 'metadata' ->> 'userId',
      v_data -> 'metadata' ->> 'user_id',
      v_customer -> 'metadata' ->> 'userId',
      v_customer -> 'metadata' ->> 'user_id',
      v_customer ->> 'external_id'
    );

    if v_user_id_text is not null then
      begin
        v_user_id := v_user_id_text::uuid;
      exception when invalid_text_representation then
        v_user_id := null;
      end;
    end if;

    if v_user_id is null and v_customer_id is not null then
      select user_id
        into v_user_id
        from public.polar_customers
       where polar_customer_id = v_customer_id
       limit 1;
    end if;

    if v_user_id is not null
      and not exists (select 1 from public.users where id = v_user_id)
    then
      v_user_id := null;
    end if;

    if v_user_id is not null and v_customer_id is not null then
      insert into public.polar_customers (
        user_id,
        polar_customer_id,
        email,
        metadata
      )
      values (
        v_user_id,
        v_customer_id,
        v_customer ->> 'email',
        coalesce(v_customer -> 'metadata', '{}'::jsonb)
      )
      on conflict (polar_customer_id) do update set
        user_id = excluded.user_id,
        email = excluded.email,
        metadata = excluded.metadata,
        updated_at = now();

      insert into public.polar_subscriptions (
        id,
        user_id,
        polar_customer_id,
        polar_product_id,
        status,
        current_period_start,
        current_period_end,
        cancel_at_period_end,
        ended_at,
        metadata,
        created_at,
        updated_at
      )
      values (
        v_data ->> 'id',
        v_user_id,
        v_customer_id,
        case
          when exists (
            select 1 from public.polar_products where id = v_product_id
          ) then v_product_id
          else null
        end,
        coalesce(v_data ->> 'status', 'unknown'),
        (v_data ->> 'current_period_start')::timestamptz,
        (v_data ->> 'current_period_end')::timestamptz,
        coalesce((v_data ->> 'cancel_at_period_end')::boolean, false),
        (v_data ->> 'ended_at')::timestamptz,
        coalesce(v_data -> 'metadata', '{}'::jsonb),
        coalesce((v_data ->> 'created_at')::timestamptz, now()),
        coalesce((v_data ->> 'modified_at')::timestamptz, now())
      )
      on conflict (id) do update set
        user_id = excluded.user_id,
        polar_customer_id = excluded.polar_customer_id,
        polar_product_id = excluded.polar_product_id,
        status = excluded.status,
        current_period_start = excluded.current_period_start,
        current_period_end = excluded.current_period_end,
        cancel_at_period_end = excluded.cancel_at_period_end,
        ended_at = excluded.ended_at,
        metadata = excluded.metadata,
        updated_at = excluded.updated_at;
    end if;
  end if;

  return true;
end;
$$;

revoke all on function public.process_polar_webhook_event(text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.process_polar_webhook_event(text, text, jsonb)
  to service_role;
