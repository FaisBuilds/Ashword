alter table public.polar_subscriptions
  drop constraint if exists polar_subscriptions_polar_customer_id_fkey;

alter table public.polar_subscriptions
  add constraint polar_subscriptions_polar_customer_id_fkey
  foreign key (polar_customer_id)
  references public.polar_customers(polar_customer_id)
  on delete set null;
