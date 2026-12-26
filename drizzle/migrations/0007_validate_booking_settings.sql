create function public.validate_booking_settings()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.booking_open_time >= new.booking_close_time
     or new.booking_slot_minutes < 15 or new.booking_slot_minutes > 120
     or new.booking_capacity < 1 or new.booking_capacity > 10
     or not (new.booking_open_days <@ array[1,2,3,4,5,6,7])
  then raise exception 'BOOKING_SETTINGS_INVALID'; end if;
  return new;
end;
$$;
revoke execute on function public.validate_booking_settings() from public, anon, authenticated;
create trigger validate_booking_settings before insert or update on public.settings
  for each row execute function public.validate_booking_settings();