
Implementation plan (based on your choices: hybrid minimal form, 1–5→label mapping, use provided key as backend secret)

1) Security + secret setup first
- Add a runtime secret `ANTHROPIC_API_KEY` (do not hardcode in client or repo).
- Use your provided key only in backend function calls.
- Note in plan: because the key was shared in chat, rotate it after implementation to reduce exposure risk.

2) Update the incident intake contract (hybrid minimal)
- Keep the app’s existing incident model compatible, but change the form to collect only:
  - emergencyType
  - location
  - description
  - affectedEstimate
  - reporterPhone
- Keep compatibility fields generated server-side:
  - `title` auto-derived from emergency type + location
  - `reporter_name` set to a neutral default (e.g., “Public Reporter”)
  - `district` mapped from location text (best-effort), fallback to location string
  - `triage_notes` used to store AI rescue suggestion

3) Frontend form refactor (`src/pages/ReportIncident.tsx`, `src/lib/civrescue.ts`)
- Replace current multi-field UI with a minimal 5-field form.
- Update Zod schema/type to validate these 5 inputs only.
- Remove manual severity selection from UI (AI will set severity).
- Keep existing mutation path (`createIncident`) so realtime + dashboard flows stay intact.

4) Backend AI scoring in existing `civrescue-api` function
- In `create-incident` flow (`supabase/functions/civrescue-api/index.ts`):
  - Validate incoming minimal payload with Zod.
  - Call Claude Messages API using `ANTHROPIC_API_KEY`.
  - Ask for strict JSON output:
    - `severity_score` (integer 1–5)
    - `rescue_action` (short actionable recommendation)
- Add defensive parsing:
  - Reject malformed/non-JSON AI output with safe error response.
  - Clamp score to 1–5 before mapping.

5) Severity mapping + persistence to MongoDB
- Map AI score to severity enum exactly as chosen:
  - 1–2 => `low`
  - 3 => `medium`
  - 4 => `high`
  - 5 => `critical`
- Persist to Mongo incidents collection:
  - existing fields (`severity`, `priority_score`, etc.)
  - new AI metadata fields:
    - `severity_score` (1–5)
    - `rescue_action` (string)
- Keep priority_score derived from mapped severity + affected count (current logic remains).

6) API response + client compatibility
- Extend incident normalization in edge function to include new fields (`severity_score`, `rescue_action`) without breaking existing consumers.
- Keep current query/mutation action names in `src/lib/civrescue-api.ts` and `src/hooks/use-civrescue.ts` so dashboard/map/volunteers continue working.

7) UX feedback and failure handling
- Show pending state while AI scoring runs.
- On Claude/API failure, return clear backend error and show user-facing toast (no silent failure).
- Do not insert incident if scoring fails (ensures every saved incident has AI severity/action).

8) Validation and regression checks
- Submit form with valid data → AI score/action generated, incident saved in Mongo, event emitted, dashboard/feed updates live.
- Verify mapped severity label is reflected in dashboard badges and sorting behavior.
- Verify rescue action is present in stored record and available for future UI rendering.
- Confirm existing assignment/map/volunteer flows remain unaffected.

Technical notes
- No SQL schema migration required (Mongo is already primary and schema-flexible).
- Realtime pipeline remains unchanged (`civrescue_events` insert on create-incident).
- Backend-only secret usage preserves credential safety; no client-side Claude calls.
