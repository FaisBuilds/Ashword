create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  token_identifier text,
  name text,
  email text,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists users_token_identifier_unique
  on public.users(token_identifier)
  where token_identifier is not null;

create index if not exists users_email_lower_idx
  on public.users(lower(email))
  where email is not null;

create table if not exists public.polar_customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  polar_customer_id text not null unique,
  email text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists polar_customers_user_id_idx
  on public.polar_customers(user_id);

create table if not exists public.polar_products (
  id text primary key,
  name text not null,
  description text,
  active boolean not null default true,
  recurring_interval text,
  metadata jsonb not null default '{}'::jsonb,
  prices jsonb not null default '[]'::jsonb,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create index if not exists polar_products_active_interval_idx
  on public.polar_products(active, recurring_interval);

create table if not exists public.polar_subscriptions (
  id text primary key,
  user_id uuid references public.users(id) on delete set null,
  polar_customer_id text references public.polar_customers(polar_customer_id),
  polar_product_id text references public.polar_products(id),
  status text not null,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  ended_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create index if not exists polar_subscriptions_user_id_idx
  on public.polar_subscriptions(user_id);

create index if not exists polar_subscriptions_customer_id_idx
  on public.polar_subscriptions(polar_customer_id);

create index if not exists polar_subscriptions_product_id_idx
  on public.polar_subscriptions(polar_product_id);

create index if not exists polar_subscriptions_user_status_idx
  on public.polar_subscriptions(user_id, status);

create unique index if not exists polar_subscriptions_one_live_per_user_idx
  on public.polar_subscriptions(user_id)
  where user_id is not null and status in ('active', 'trialing');

create table if not exists public.polar_webhook_events (
  event_id text primary key,
  event_type text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_error text
);

create index if not exists polar_webhook_events_type_received_idx
  on public.polar_webhook_events(event_type, received_at desc);

create index if not exists polar_webhook_events_processed_idx
  on public.polar_webhook_events(processed_at);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger users_set_updated_at
before update on public.users
for each row execute function public.set_updated_at();

create trigger polar_customers_set_updated_at
before update on public.polar_customers
for each row execute function public.set_updated_at();

create trigger polar_products_set_updated_at
before update on public.polar_products
for each row execute function public.set_updated_at();

create trigger polar_subscriptions_set_updated_at
before update on public.polar_subscriptions
for each row execute function public.set_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (
    id,
    name,
    email,
    image_url
  )
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'preferred_username'
    ),
    new.email,
    coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      new.raw_user_meta_data ->> 'picture'
    )
  )
  on conflict (id) do update set
    name = excluded.name,
    email = excluded.email,
    image_url = excluded.image_url,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

alter table public.users enable row level security;
alter table public.polar_customers enable row level security;
alter table public.polar_products enable row level security;
alter table public.polar_subscriptions enable row level security;
alter table public.polar_webhook_events enable row level security;

create policy "Users can select their own profile"
on public.users
for select
to authenticated
using ((select auth.uid()) = id);

create policy "Users can insert their own profile"
on public.users
for insert
to authenticated
with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
on public.users
for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Users can delete their own profile"
on public.users
for delete
to authenticated
using ((select auth.uid()) = id);

create policy "Service role can manage profiles"
on public.users
for all
to service_role
using (true)
with check (true);

create policy "Users can select their own Polar customer"
on public.polar_customers
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Service role can manage Polar customers"
on public.polar_customers
for all
to service_role
using (true)
with check (true);

create policy "Anyone can select active Polar products"
on public.polar_products
for select
to anon, authenticated
using (active);

create policy "Service role can manage Polar products"
on public.polar_products
for all
to service_role
using (true)
with check (true);

create policy "Users can select their own Polar subscriptions"
on public.polar_subscriptions
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Service role can manage Polar subscriptions"
on public.polar_subscriptions
for all
to service_role
using (true)
with check (true);

create policy "Service role can manage Polar webhook events"
on public.polar_webhook_events
for all
to service_role
using (true)
with check (true);
