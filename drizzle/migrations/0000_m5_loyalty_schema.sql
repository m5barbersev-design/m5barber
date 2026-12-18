-- Roles
create type public.app_role as enum ('admin');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read their own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- The first account ever created becomes the salon manager (admin).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(5005);
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Salon settings (single row)
create table public.settings (
  id boolean primary key default true check (id),
  salon_name text not null default 'M5 Barber',
  stamps_required integer not null default 10 check (stamps_required between 2 and 50),
  stamps_per_visit integer not null default 1 check (stamps_per_visit between 1 and 10),
  reminder_days integer not null default 15 check (reminder_days between 1 and 365),
  referral_bonus integer not null default 1 check (referral_bonus between 0 and 10),
  default_country_code text not null default '' check (default_country_code ~ '^[0-9]{0,4}$'),
  reminder_message text not null default '{prenom}, ton dégradé repousse. On te garde un fauteuil cette semaine ?',
  updated_at timestamptz not null default now()
);
grant select, update on public.settings to authenticated;
grant all on public.settings to service_role;
alter table public.settings enable row level security;
create policy "Admins read settings" on public.settings
  for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update settings" on public.settings
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
insert into public.settings (id) values (true);

-- Customers
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  card_code text not null unique,
  first_name text not null check (char_length(first_name) between 1 and 60),
  phone text not null unique check (phone ~ '^[0-9]{6,15}$'),
  stamps integer not null default 0 check (stamps >= 0),
  rewards integer not null default 0 check (rewards >= 0),
  last_visit_at timestamptz,
  referral_code text not null unique,
  referred_by uuid references public.customers(id) on delete set null,
  created_at timestamptz not null default now()
);
create index customers_referred_by_idx on public.customers (referred_by);
create index customers_last_visit_idx on public.customers (last_visit_at);
create index customers_created_at_idx on public.customers (created_at desc);
grant select, insert, update, delete on public.customers to authenticated;
grant all on public.customers to service_role;
alter table public.customers enable row level security;
create policy "Admins manage customers" on public.customers
  for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- Visits / history
create table public.visits (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  kind text not null check (kind in ('visit', 'reward')),
  stamps_added integer not null default 0,
  referrer_id uuid references public.customers(id) on delete set null,
  referrer_stamps_added integer not null default 0,
  created_at timestamptz not null default now()
);
create index visits_customer_idx on public.visits (customer_id, created_at desc);
create index visits_referrer_idx on public.visits (referrer_id);
create index visits_created_at_idx on public.visits (created_at desc);
grant select, insert, update, delete on public.visits to authenticated;
grant all on public.visits to service_role;
alter table public.visits enable row level security;
create policy "Admins manage visits" on public.visits
  for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- Helpers (run with the caller's rights: row-level security still applies)
create or replace function public.gen_code(_len integer)
returns text language sql volatile set search_path = public as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, _len)
$$;

-- Adds stamps; every time the threshold is reached, stamps roll over into one free cut.
create or replace function public.credit_stamps(_customer_id uuid, _n integer, _required integer)
returns integer language plpgsql set search_path = public as $$
declare _s integer; _earned integer;
begin
  select stamps into _s from public.customers where id = _customer_id for update;
  if not found then return 0; end if;
  _earned := (_s + _n) / _required;
  update public.customers
    set stamps = (_s + _n) % _required, rewards = rewards + _earned
    where id = _customer_id;
  return _earned;
end $$;

create or replace function public.uncredit_stamps(_customer_id uuid, _n integer, _required integer)
returns void language plpgsql set search_path = public as $$
declare _s integer; _r integer;
begin
  select stamps, rewards into _s, _r from public.customers where id = _customer_id for update;
  if not found then return; end if;
  _s := _s - _n;
  while _s < 0 and _r > 0 loop
    _s := _s + _required;
    _r := _r - 1;
  end loop;
  if _s < 0 then _s := 0; end if;
  update public.customers set stamps = _s, rewards = _r where id = _customer_id;
end $$;

create or replace function public.create_customer(_first_name text, _phone text, _referral_code text default null)
returns public.customers language plpgsql set search_path = public as $$
declare _ref uuid; _card text; _rc text; _row public.customers;
begin
  if exists (select 1 from public.customers where phone = _phone) then
    raise exception 'PHONE_EXISTS';
  end if;
  if coalesce(trim(_referral_code), '') <> '' then
    select id into _ref from public.customers where referral_code = upper(trim(_referral_code));
  end if;
  loop
    _card := public.gen_code(6);
    exit when not exists (select 1 from public.customers where card_code = _card);
  end loop;
  loop
    _rc := public.gen_code(5);
    exit when not exists (select 1 from public.customers where referral_code = _rc);
  end loop;
  insert into public.customers (card_code, first_name, phone, referral_code, referred_by)
  values (_card, trim(_first_name), _phone, _rc, _ref)
  returning * into _row;
  return _row;
end $$;

-- One cut = stamps_per_visit stamps. On the referred customer's first cut,
-- both the customer and the referrer get the referral bonus.
create or replace function public.add_stamp(_customer_id uuid)
returns jsonb language plpgsql set search_path = public as $$
declare
  _set public.settings; _c public.customers; _first boolean;
  _earned integer; _added integer; _ref uuid := null; _ref_added integer := 0;
begin
  select * into _set from public.settings limit 1;
  select * into _c from public.customers where id = _customer_id for update;
  if not found then raise exception 'CUSTOMER_NOT_FOUND'; end if;
  if exists (select 1 from public.visits where customer_id = _customer_id and kind = 'visit'
             and created_at > now() - interval '5 seconds') then
    raise exception 'TOO_FAST';
  end if;
  _first := not exists (select 1 from public.visits where customer_id = _customer_id and kind = 'visit');
  _added := _set.stamps_per_visit;
  if _first and _c.referred_by is not null and _set.referral_bonus > 0
     and exists (select 1 from public.customers where id = _c.referred_by) then
    _ref := _c.referred_by;
    _ref_added := _set.referral_bonus;
    _added := _added + _set.referral_bonus;
    perform public.credit_stamps(_ref, _ref_added, _set.stamps_required);
  end if;
  _earned := public.credit_stamps(_customer_id, _added, _set.stamps_required);
  update public.customers set last_visit_at = now() where id = _customer_id returning * into _c;
  insert into public.visits (customer_id, kind, stamps_added, referrer_id, referrer_stamps_added)
  values (_customer_id, 'visit', _added, _ref, _ref_added);
  return jsonb_build_object(
    'first_name', _c.first_name, 'stamps', _c.stamps, 'rewards', _c.rewards,
    'required', _set.stamps_required, 'earned', _earned, 'referral_bonus', _ref is not null);
end $$;

create or replace function public.redeem_reward(_customer_id uuid)
returns jsonb language plpgsql set search_path = public as $$
declare _c public.customers;
begin
  select * into _c from public.customers where id = _customer_id for update;
  if not found then raise exception 'CUSTOMER_NOT_FOUND'; end if;
  if _c.rewards < 1 then raise exception 'NO_REWARD'; end if;
  update public.customers set rewards = rewards - 1, last_visit_at = now()
    where id = _customer_id returning * into _c;
  insert into public.visits (customer_id, kind) values (_customer_id, 'reward');
  return jsonb_build_object('first_name', _c.first_name, 'rewards', _c.rewards);
end $$;

-- Cancels the customer's most recent action (stamp or free cut used).
create or replace function public.undo_last_action(_customer_id uuid)
returns jsonb language plpgsql set search_path = public as $$
declare _set public.settings; _v public.visits; _c public.customers;
begin
  select * into _set from public.settings limit 1;
  select * into _c from public.customers where id = _customer_id for update;
  if not found then raise exception 'CUSTOMER_NOT_FOUND'; end if;
  select * into _v from public.visits where customer_id = _customer_id
    order by created_at desc limit 1;
  if not found then raise exception 'NOTHING_TO_UNDO'; end if;
  if _v.kind = 'reward' then
    update public.customers set rewards = rewards + 1 where id = _customer_id;
  else
    perform public.uncredit_stamps(_customer_id, _v.stamps_added, _set.stamps_required);
    if _v.referrer_id is not null then
      perform public.uncredit_stamps(_v.referrer_id, _v.referrer_stamps_added, _set.stamps_required);
    end if;
  end if;
  delete from public.visits where id = _v.id;
  update public.customers
    set last_visit_at = (select max(created_at) from public.visits where customer_id = _customer_id)
    where id = _customer_id returning * into _c;
  return jsonb_build_object('first_name', _c.first_name, 'stamps', _c.stamps,
    'rewards', _c.rewards, 'kind', _v.kind);
end $$;

revoke execute on function public.gen_code(integer) from public, anon;
revoke execute on function public.credit_stamps(uuid, integer, integer) from public, anon;
revoke execute on function public.uncredit_stamps(uuid, integer, integer) from public, anon;
revoke execute on function public.create_customer(text, text, text) from public, anon;
revoke execute on function public.add_stamp(uuid) from public, anon;
revoke execute on function public.redeem_reward(uuid) from public, anon;
revoke execute on function public.undo_last_action(uuid) from public, anon;
grant execute on function public.gen_code(integer) to authenticated, service_role;
grant execute on function public.credit_stamps(uuid, integer, integer) to authenticated, service_role;
grant execute on function public.uncredit_stamps(uuid, integer, integer) to authenticated, service_role;
grant execute on function public.create_customer(text, text, text) to authenticated, service_role;
grant execute on function public.add_stamp(uuid) to authenticated, service_role;
grant execute on function public.redeem_reward(uuid) to authenticated, service_role;
grant execute on function public.undo_last_action(uuid) to authenticated, service_role;