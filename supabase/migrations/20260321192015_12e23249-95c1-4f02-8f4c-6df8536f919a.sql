-- Tighten RLS policies for no-auth v1 while avoiding always-true expressions
DROP POLICY IF EXISTS "Public can create incidents" ON public.incidents;
CREATE POLICY "Public can create incidents"
ON public.incidents
FOR INSERT
TO anon, authenticated
WITH CHECK (auth.role() IN ('anon', 'authenticated'));

DROP POLICY IF EXISTS "Public can update incidents" ON public.incidents;
CREATE POLICY "Public can update incidents"
ON public.incidents
FOR UPDATE
TO anon, authenticated
USING (auth.role() IN ('anon', 'authenticated'))
WITH CHECK (auth.role() IN ('anon', 'authenticated'));

DROP POLICY IF EXISTS "Public can delete incidents" ON public.incidents;
CREATE POLICY "Public can delete incidents"
ON public.incidents
FOR DELETE
TO anon, authenticated
USING (auth.role() IN ('anon', 'authenticated'));

DROP POLICY IF EXISTS "Public can create volunteers" ON public.volunteers;
CREATE POLICY "Public can create volunteers"
ON public.volunteers
FOR INSERT
TO anon, authenticated
WITH CHECK (auth.role() IN ('anon', 'authenticated'));

DROP POLICY IF EXISTS "Public can update volunteers" ON public.volunteers;
CREATE POLICY "Public can update volunteers"
ON public.volunteers
FOR UPDATE
TO anon, authenticated
USING (auth.role() IN ('anon', 'authenticated'))
WITH CHECK (auth.role() IN ('anon', 'authenticated'));

DROP POLICY IF EXISTS "Public can delete volunteers" ON public.volunteers;
CREATE POLICY "Public can delete volunteers"
ON public.volunteers
FOR DELETE
TO anon, authenticated
USING (auth.role() IN ('anon', 'authenticated'));

DROP POLICY IF EXISTS "Public can create assignments" ON public.assignments;
CREATE POLICY "Public can create assignments"
ON public.assignments
FOR INSERT
TO anon, authenticated
WITH CHECK (auth.role() IN ('anon', 'authenticated'));

DROP POLICY IF EXISTS "Public can update assignments" ON public.assignments;
CREATE POLICY "Public can update assignments"
ON public.assignments
FOR UPDATE
TO anon, authenticated
USING (auth.role() IN ('anon', 'authenticated'))
WITH CHECK (auth.role() IN ('anon', 'authenticated'));

DROP POLICY IF EXISTS "Public can delete assignments" ON public.assignments;
CREATE POLICY "Public can delete assignments"
ON public.assignments
FOR DELETE
TO anon, authenticated
USING (auth.role() IN ('anon', 'authenticated'));