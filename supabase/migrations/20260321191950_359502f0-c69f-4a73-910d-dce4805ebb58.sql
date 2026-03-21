-- Enums for incident and assignment workflows
DO $$ BEGIN
  CREATE TYPE public.incident_severity AS ENUM ('critical', 'high', 'medium', 'low');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.incident_status AS ENUM ('reported', 'active', 'contained', 'resolved');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.assignment_status AS ENUM ('assigned', 'en_route', 'on_site', 'completed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.volunteer_availability AS ENUM ('available', 'busy', 'offline');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Core incidents table
CREATE TABLE IF NOT EXISTS public.incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  incident_type TEXT NOT NULL,
  severity public.incident_severity NOT NULL,
  status public.incident_status NOT NULL DEFAULT 'reported',
  district TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  affected_estimate INTEGER NOT NULL DEFAULT 0 CHECK (affected_estimate >= 0),
  priority_score INTEGER NOT NULL DEFAULT 0,
  reporter_name TEXT NOT NULL,
  reporter_phone TEXT NOT NULL,
  description TEXT NOT NULL,
  triage_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Volunteers table
CREATE TABLE IF NOT EXISTS public.volunteers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  district TEXT NOT NULL,
  skills TEXT[] NOT NULL DEFAULT '{}',
  availability public.volunteer_availability NOT NULL DEFAULT 'available',
  last_check_in TIMESTAMPTZ,
  status_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Assignment board table
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  volunteer_id UUID NOT NULL REFERENCES public.volunteers(id) ON DELETE CASCADE,
  status public.assignment_status NOT NULL DEFAULT 'assigned',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes TEXT,
  UNIQUE (incident_id, volunteer_id)
);

-- Updated at helper trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_incidents_updated_at ON public.incidents;
CREATE TRIGGER set_incidents_updated_at
BEFORE UPDATE ON public.incidents
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_volunteers_updated_at ON public.volunteers;
CREATE TRIGGER set_volunteers_updated_at
BEFORE UPDATE ON public.volunteers
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_assignments_updated_at ON public.assignments;
CREATE TRIGGER set_assignments_updated_at
BEFORE UPDATE ON public.assignments
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_incidents_status ON public.incidents(status);
CREATE INDEX IF NOT EXISTS idx_incidents_severity ON public.incidents(severity);
CREATE INDEX IF NOT EXISTS idx_incidents_district ON public.incidents(district);
CREATE INDEX IF NOT EXISTS idx_volunteers_district ON public.volunteers(district);
CREATE INDEX IF NOT EXISTS idx_volunteers_availability ON public.volunteers(availability);
CREATE INDEX IF NOT EXISTS idx_assignments_incident ON public.assignments(incident_id);
CREATE INDEX IF NOT EXISTS idx_assignments_volunteer ON public.assignments(volunteer_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON public.assignments(status);

-- Enable RLS
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

-- Open policies for no-auth v1 operations tool behavior
DROP POLICY IF EXISTS "Public can read incidents" ON public.incidents;
CREATE POLICY "Public can read incidents"
ON public.incidents
FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Public can create incidents" ON public.incidents;
CREATE POLICY "Public can create incidents"
ON public.incidents
FOR INSERT
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update incidents" ON public.incidents;
CREATE POLICY "Public can update incidents"
ON public.incidents
FOR UPDATE
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete incidents" ON public.incidents;
CREATE POLICY "Public can delete incidents"
ON public.incidents
FOR DELETE
USING (true);

DROP POLICY IF EXISTS "Public can read volunteers" ON public.volunteers;
CREATE POLICY "Public can read volunteers"
ON public.volunteers
FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Public can create volunteers" ON public.volunteers;
CREATE POLICY "Public can create volunteers"
ON public.volunteers
FOR INSERT
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update volunteers" ON public.volunteers;
CREATE POLICY "Public can update volunteers"
ON public.volunteers
FOR UPDATE
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete volunteers" ON public.volunteers;
CREATE POLICY "Public can delete volunteers"
ON public.volunteers
FOR DELETE
USING (true);

DROP POLICY IF EXISTS "Public can read assignments" ON public.assignments;
CREATE POLICY "Public can read assignments"
ON public.assignments
FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Public can create assignments" ON public.assignments;
CREATE POLICY "Public can create assignments"
ON public.assignments
FOR INSERT
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update assignments" ON public.assignments;
CREATE POLICY "Public can update assignments"
ON public.assignments
FOR UPDATE
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete assignments" ON public.assignments;
CREATE POLICY "Public can delete assignments"
ON public.assignments
FOR DELETE
USING (true);

-- Realtime publication for live subscriptions
ALTER PUBLICATION supabase_realtime ADD TABLE public.incidents;
ALTER PUBLICATION supabase_realtime ADD TABLE public.volunteers;
ALTER PUBLICATION supabase_realtime ADD TABLE public.assignments;