
CivRescue implementation plan (MongoDB as primary data layer)

1) Confirmed scope to implement
- Use MongoDB as the primary datastore (replace current app data reads/writes from existing backend tables).
- Keep instant live updates across Dashboard, Live Map, Report Incident, and Volunteers.
- Keep incident intake text-only (no attachment upload in this phase).

2) Security + setup first
- Treat the shared MongoDB URI as compromised since it was posted in chat:
  - Ask you to rotate the MongoDB password in Atlas.
  - Store the new URI as a secure runtime secret (not in frontend code).
- Keep frontend free of direct MongoDB access; all DB access goes through backend functions.

3) Backend function layer (Mongo API for CivRescue)
- Add a backend function module (e.g. `civrescue-api`) to handle:
  - `GET incidents`, `POST incident`, `PATCH incident status`
  - `GET volunteers`
  - `GET assignments`, `POST assignment`, `PATCH assignment status`
  - Optional combined dashboard payload endpoint to reduce round trips.
- Implement strict request validation (Zod) for every write action.
- Preserve existing triage logic server-side for consistency (`priority_score`, `incident_code`, timestamps).

4) MongoDB data model mapping
- Collections:
  - `incidents`
  - `volunteers`
  - `assignments`
- ID strategy:
  - Store Mongo `_id` but return normalized `id` string to frontend so current UI components keep working.
- Indexes:
  - incidents: `priority_score`, `status`, `severity`, `district`, `created_at`
  - volunteers: `district`, `availability`
  - assignments: `incident_id`, `volunteer_id`, `status`, unique `(incident_id, volunteer_id)`

5) Realtime strategy (instant updates while Mongo is source of truth)
- Keep Mongo as source of truth.
- Add a lightweight backend realtime “event bus” table (signal only, not business storage), e.g. `civrescue_events`.
- On every successful Mongo mutation, backend function emits a small event row (`topic`, `entity_id`, `changed_at`).
- Frontend subscribes to this realtime event stream and invalidates React Query caches immediately.
- Result: UI still updates instantly without polling, while data itself lives in MongoDB.

6) Frontend refactor (minimal UI disruption)
- Replace direct table queries in `use-civrescue.ts` with backend function calls.
- Keep current pages/components mostly unchanged:
  - Dashboard KPIs and queue
  - Live Map filters and quick actions
  - Validated Report Incident flow
  - Volunteer roster + assignment board
- Update loading/error states for function-based responses.
- Keep existing dark command-center UI intact.

7) Data bootstrapping + compatibility
- Move baseline seed logic into backend function:
  - If Mongo collections are empty, insert initial incidents/volunteers once.
- Keep response field names aligned with current UI contracts to avoid page rewrites.

8) Migration + rollout sequence
- Step A: Add secrets + backend function scaffolding + Mongo client connection handling.
- Step B: Implement read/write endpoints with validation and indexes.
- Step C: Add realtime signal table/migration and mutation event emission.
- Step D: Refactor `use-civrescue.ts` to call backend functions and subscribe to event stream.
- Step E: Verify all pages and cross-page sync, then retire dependency on legacy table CRUD path.

Technical details
- No direct Mongo calls from browser (prevents credential leakage).
- Backend functions will include CORS handling and structured error payloads.
- Realtime remains push-based via event signaling; no manual refresh or polling needed.
- Existing app routes and UI architecture remain the same; this is primarily a data-layer migration.

Validation checklist (post-implementation)
- Report a new incident → appears instantly on Dashboard + Map.
- Dispatch volunteer from Map → Assignment Board updates instantly.
- Change assignment status to completed → volunteer returns to available instantly.
- Filters on Map/Volunteers still behave correctly.
- Empty-state seeding runs once when Mongo is empty.
