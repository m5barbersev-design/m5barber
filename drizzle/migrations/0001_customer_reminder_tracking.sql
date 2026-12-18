ALTER TABLE public.customers ADD COLUMN last_reminder_at timestamptz;

-- True once a reminder was sent after the customer's last visit (or sign-up if never came).
ALTER TABLE public.customers ADD COLUMN reminded_since_visit boolean
  GENERATED ALWAYS AS (
    last_reminder_at IS NOT NULL AND last_reminder_at > COALESCE(last_visit_at, created_at)
  ) STORED;