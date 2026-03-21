
Goal: Add a public SMS webhook that ingests incoming Twilio messages, uses Claude to extract incident fields, writes a new incident to MongoDB, and pushes realtime updates so the dashboard/map update automatically.

1) Secure credentials and webhook contract
- Store Twilio credentials as backend secrets (do not hardcode): `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`.
- Keep using existing secrets already present for AI/Mongo/realtime.
- Validate incoming webhook authenticity:
  - Verify `X-Twilio-Signature` using `TWILIO_AUTH_TOKEN`.
  - Verify posted `AccountSid` matches `TWILIO_ACCOUNT_SID`.
- This is a public endpoint (no user JWT), so signature validation is the access control.

2) Create a new backend function for inbound SMS
- Add a new function (e.g. `supabase/functions/twilio-sms-webhook/index.ts`) dedicated to Twilio webhook handling.
- Implement:
  - CORS + `OPTIONS`.
  - `POST` parsing for `application/x-www-form-urlencoded` (Twilio format).
  - Zod validation for fields like `Body`, `From`, `To`, `MessageSid`, `AccountSid`.
- Return Twilio-compatible success response (simple TwiML or 200 text) to prevent retries.

3) Claude extraction pipeline (structured)
- In webhook function, call Claude with a strict extraction prompt to produce:
  - `location`
  - `severity_score` (1–5)
  - `people_count`
  - `emergency_type`
  - optional short `rescue_action/triage_notes`
- Validate AI output with Zod and clamp/sanitize values.
- Convert extracted severity score to existing severity enum (`low|medium|high|critical`) via current mapping logic.

4) Persist incident in MongoDB using existing domain logic
- Reuse current conventions from `civrescue-api`:
  - district inference from location (Gujarat districts map)
  - coordinates mapping for known districts
  - incident code generation
  - priority score calculation
  - timestamps/status defaults
- Insert into MongoDB `incidents` collection with reporter from SMS sender (`From`) and message text as description/notes.
- Seed/index guard can mirror existing function behavior to avoid collection/index drift.

5) Trigger realtime updates for dashboard/live map
- After insert, emit `incident.changed` into `civrescue_events` using service-role client (same pattern as existing function).
- No frontend changes required for live refresh because current React Query + realtime subscription already invalidates and refetches incidents.

6) Configure Twilio number webhook
- Point Twilio number `+12604684517` incoming message webhook to this new endpoint URL.
- Use HTTP POST.
- This is required so Twilio actually sends SMS payloads to your backend.

7) Validation and regression checks
- Test webhook with signed Twilio-like payload (happy path + invalid signature path).
- Confirm:
  - new incident appears in MongoDB
  - dashboard list updates without refresh
  - live map shows new pin in realtime
  - malformed SMS/AI failures return safe errors without crashing
- Ensure existing flows (`/report-incident`, status updates, volunteer dispatch) remain unchanged.

Technical details (implementation choices)
- Files touched:
  - New: `supabase/functions/twilio-sms-webhook/index.ts`
  - Optional minor refactor: `supabase/functions/civrescue-api/index.ts` only if extracting shared helper logic; otherwise leave unchanged.
- No database schema migration needed (data source remains MongoDB + existing realtime event table).
- Recommended hardening:
  - idempotency by `MessageSid` (avoid duplicate incident on Twilio retry),
  - conservative fallback extraction when AI returns partial data,
  - rotate Twilio auth token after setup since it was shared in chat.
