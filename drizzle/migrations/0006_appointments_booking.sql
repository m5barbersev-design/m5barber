alter table public.settings
  add column booking_open_time time not null default '09:00',
  add column booking_close_time time not null default '20:00',
  add column booking_slot_minutes integer not null default 30,
  add column booking_capacity integer not null default 1,
  add column booking_open_days integer[] not null default '{1,2,3,4,5,6}';

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'booked' check (status in ('booked', 'cancelled')),
  created_at timestamptz not null default now()
);
create index appointments_customer_id_idx on public.appointments (customer_id);
create index appointments_booked_starts_at_idx on public.appointments (starts_at) where status = 'booked';
grant select, insert, update, delete on public.appointments to authenticated;
grant all on public.appointments to service_role;
alter table public.appointments enable row level security;
create policy "Admins manage appointments" on public.appointments for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- The salon is in Bamako: opening hours are read in that time zone.
-- Functions run with the caller's rights: row-level security still applies.
create function public.booking_slots(_day date)
returns jsonb language sql stable set search_path = public as $$
  with s as (select * from public.settings limit 1),
  slots as (
    select gs as starts_at, gs + make_interval(mins => s.booking_slot_minutes) as ends_at, s.booking_capacity
    from s, generate_series(
      (_day + s.booking_open_time) at time zone 'Africa/Bamako',
      (_day + s.booking_close_time) at time zone 'Africa/Bamako' - make_interval(mins => s.booking_slot_minutes),
      make_interval(mins => s.booking_slot_minutes)
    ) gs
    where extract(isodow from _day)::int = any (s.booking_open_days)
      and s.booking_slot_minutes > 0
      and _day <= (now() at time zone 'Africa/Bamako')::date + 14
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'starts_at', sl.starts_at,
    'free', sl.starts_at > now() and (
      select count(*) from public.appointments a
      where a.status = 'booked' and a.starts_at < sl.ends_at and a.ends_at > sl.starts_at
    ) < sl.booking_capacity
  ) order by sl.starts_at), '[]'::jsonb)
  from slots sl;
$$;

create function public.book_appointment(_customer_id uuid, _starts_at timestamptz)
returns public.appointments language plpgsql set search_path = public as $$
declare
  s public.settings;
  local_ts timestamp;
  d date;
  dur interval;
  a public.appointments;
begin
  select * into s from public.settings limit 1;
  -- One booking at a time: two phones cannot take the same slot.
  perform pg_advisory_xact_lock(hashtext('m5_booking'));
  if not exists (select 1 from public.customers where id = _customer_id) then
    raise exception 'CUSTOMER_NOT_FOUND';
  end if;
  local_ts := _starts_at at time zone 'Africa/Bamako';
  d := local_ts::date;
  dur := make_interval(mins => s.booking_slot_minutes);
  if _starts_at <= now()
     or d > (now() at time zone 'Africa/Bamako')::date + 14
     or not (extract(isodow from d)::int = any (s.booking_open_days))
     or local_ts < d + s.booking_open_time
     or local_ts + dur > d + s.booking_close_time
     or (extract(epoch from (local_ts - (d + s.booking_open_time)))::int % (s.booking_slot_minutes * 60)) <> 0
  then
    raise exception 'SLOT_INVALID';
  end if;
  if exists (
    select 1 from public.appointments
    where customer_id = _customer_id and status = 'booked' and ends_at > now()
  ) then
    raise exception 'ALREADY_BOOKED';
  end if;
  if (
    select count(*) from public.appointments x
    where x.status = 'booked' and x.starts_at < _starts_at + dur and x.ends_at > _starts_at
  ) >= s.booking_capacity then
    raise exception 'SLOT_TAKEN';
  end if;
  insert into public.appointments (customer_id, starts_at, ends_at)
  values (_customer_id, _starts_at, _starts_at + dur)
  returning * into a;
  return a;
end;
$$;

create function public.cancel_appointment(_customer_id uuid)
returns integer language plpgsql set search_path = public as $$
declare n integer;
begin
  update public.appointments set status = 'cancelled'
  where customer_id = _customer_id and status = 'booked' and ends_at > now();
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.booking_slots(date) from public, anon;
revoke execute on function public.book_appointment(uuid, timestamptz) from public, anon;
revoke execute on function public.cancel_appointment(uuid) from public, anon;
grant execute on function public.booking_slots(date) to authenticated, service_role;
grant execute on function public.book_appointment(uuid, timestamptz) to authenticated, service_role;
grant execute on function public.cancel_appointment(uuid) to authenticated, service_role;