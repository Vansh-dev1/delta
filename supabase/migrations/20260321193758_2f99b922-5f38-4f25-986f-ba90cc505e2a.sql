CREATE TABLE IF NOT EXISTS public.civrescue_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic TEXT NOT NULL,
  entity_id TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.civrescue_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read civrescue events" ON public.civrescue_events;
CREATE POLICY "Public can read civrescue events"
ON public.civrescue_events
FOR SELECT
TO public
USING (true);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'civrescue_events'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.civrescue_events;
  END IF;
END;
$$;