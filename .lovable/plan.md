
1) Audit existing implementation and keep what already works
- Reuse the existing `/volunteers` route and current roster table (name, skills, district, availability already present).
- Reuse existing data/mutations from `useCivRescue()` (`incidents`, `volunteers`, `assignments`, `createAssignment`, `updateAssignmentStatus`) so no backend contract changes are needed.

2) Redesign Assignment Board to “per-incident cards”
- Replace the current assignment-list rendering in `src/pages/Volunteers.tsx` with incident-centric cards.
- For each incident card, show:
  - Incident title, district, severity, and status badges.
  - Existing assigned volunteers for that incident (if any), including assignment status controls.
  - A volunteer selector (available volunteers only) + “Assign Volunteer” button.

3) Implement assignment action for any incident
- Add local state keyed by incident ID (selected volunteer per card) so each incident can independently assign a volunteer.
- On assign click, call `createAssignment.mutate({ incidentId, volunteerId })`.
- Disable assign button when no volunteer is selected or mutation is pending.
- Handle duplicate-assignment backend errors gracefully (show friendly message instead of raw error).

4) Add toast notification behavior
- Import `toast` from `@/components/ui/use-toast`.
- Show success toast only in mutation `onSuccess` callback with wording like:
  - Title: “Volunteer assigned”
  - Description: “SMS alert sent to {volunteer name}.”
- Show destructive toast in `onError` for failed assignment attempts.

5) Keep existing assignment lifecycle controls
- Preserve status dropdown updates (`assigned`, `en_route`, `on_site`, `completed`) for existing assignments under each incident card.
- Continue using `updateAssignmentStatus.mutate(...)` exactly as now.

6) Validation checklist
- Volunteers page still shows full roster (name, skills, district, availability).
- Assignment board now lists incidents and allows assigning volunteers per incident.
- On successful assignment, toast appears with “SMS alert sent…” message.
- Existing status update flows still work.
- No regressions on `/`, `/live-map`, and `/report-incident`.

Technical details
- Primary file to update: `src/pages/Volunteers.tsx`.
- No schema migration required.
- No backend function changes required; uses existing `create-assignment` and `update-assignment-status` actions.
