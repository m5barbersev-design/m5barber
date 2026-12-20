-- Annuler une relance doit passer par la même règle que mark_reminded : aucune
-- écriture read-then-write depuis le navigateur (voir AGENTS.md).
CREATE OR REPLACE FUNCTION public.unmark_reminded(_customer_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  c public.customers;
BEGIN
  UPDATE public.customers
     SET reminder_count = 0,
         last_reminder_at = NULL
   WHERE id = _customer_id
  RETURNING * INTO c;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'CUSTOMER_NOT_FOUND';
  END IF;
  RETURN jsonb_build_object('first_name', c.first_name, 'reminder_count', c.reminder_count);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.unmark_reminded(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unmark_reminded(uuid) TO authenticated, service_role;
