ALTER TABLE public.customers ADD COLUMN reminder_count integer NOT NULL DEFAULT 0;
COMMENT ON COLUMN public.customers.reminder_count IS 'Reminders sent for the current absence; only meaningful while reminded_since_visit is true.';

-- Records one reminder: the count restarts at 1 when the customer came back since the previous one.
CREATE OR REPLACE FUNCTION public.mark_reminded(_customer_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  c public.customers;
BEGIN
  UPDATE public.customers
     SET reminder_count = CASE WHEN reminded_since_visit THEN reminder_count + 1 ELSE 1 END,
         last_reminder_at = now()
   WHERE id = _customer_id
   RETURNING * INTO c;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'CUSTOMER_NOT_FOUND';
  END IF;
  RETURN jsonb_build_object('first_name', c.first_name, 'reminder_count', c.reminder_count);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.mark_reminded(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_reminded(uuid) TO authenticated, service_role;