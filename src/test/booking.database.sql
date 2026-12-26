-- Integration rules: run with privileged Cloud access. Every fixture is
-- deleted by its returned ID; the salon's real clients are never changed.
DO $$
DECLARE
  c1 public.customers;
  c2 public.customers;
  slot timestamptz;
  a public.appointments;
  removed integer;
BEGIN
  c1 := public.create_customer('TEST RDV REGLES 1', '223' || floor(10000000 + random() * 89999999)::text, '');
  c2 := public.create_customer('TEST RDV REGLES 2', '223' || floor(10000000 + random() * 89999999)::text, '');
  select (x->>'starts_at')::timestamptz into slot
  from generate_series(1, 14) d,
  lateral jsonb_array_elements(public.booking_slots((now() at time zone 'Africa/Bamako')::date + d)) x
  where (x->>'free')::boolean
  order by (x->>'starts_at')::timestamptz limit 1;
  if slot is null then raise exception 'TEST: no free slot'; end if;
  a := public.book_appointment(c1.id, slot);
  if a.customer_id <> c1.id or a.status <> 'booked' then raise exception 'TEST: booking failed'; end if;

  begin
    perform public.book_appointment(c1.id, slot + interval '30 minutes');
    raise exception 'TEST: a customer booked twice';
  exception when raise_exception then
    if SQLERRM <> 'ALREADY_BOOKED' then raise; end if;
  end;
  begin
    perform public.book_appointment(c2.id, slot);
    raise exception 'TEST: slot over capacity';
  exception when raise_exception then
    if SQLERRM <> 'SLOT_TAKEN' then raise; end if;
  end;
  begin
    perform public.book_appointment(c2.id, now() - interval '1 day');
    raise exception 'TEST: past slot accepted';
  exception when raise_exception then
    if SQLERRM <> 'SLOT_INVALID' then raise; end if;
  end;
  begin
    perform public.book_appointment(c2.id, slot + interval '1 minute');
    raise exception 'TEST: unaligned slot accepted';
  exception when raise_exception then
    if SQLERRM <> 'SLOT_INVALID' then raise; end if;
  end;
  begin
    perform public.book_appointment(c2.id, slot + interval '30 days');
    raise exception 'TEST: beyond 14 days accepted';
  exception when raise_exception then
    if SQLERRM <> 'SLOT_INVALID' then raise; end if;
  end;
  removed := public.cancel_appointment(c1.id);
  if removed <> 1 then raise exception 'TEST: cancellation failed'; end if;
  a := public.book_appointment(c2.id, slot);
  if a.customer_id <> c2.id then raise exception 'TEST: cancelled slot not released'; end if;
  if exists (select 1 from public.customers where id in (c1.id, c2.id) and stamps <> 0) then
    raise exception 'TEST: booking changed stamps';
  end if;
  delete from public.customers where id in (c1.id, c2.id);
END;
$$;
