
Goal: Make `/volunteers` production-ready by fixing broken volunteer data, enabling reliable assignment for all availability states, and polishing UX/error handling.

What is currently broken
- Volunteer records are coming back as `"undefined"` for key fields (`full_name`, `district`, `availability`, timestamps), so roster quality is poor and “available volunteers” becomes 0.
- Assignment UX is functional but not robust enough for “professional” operations (limited validation feedback, no clear handling for busy/offline assignment policy).
- Console warnings indicate component quality issues (`Badge` not `forwardRef`) that should be cleaned up.

Implementation plan

1) Fix data correctness at source (backend normalization + backfill)
- Update `supabase/functions/civrescue-api/index.ts`:
  - Harden `normalizeVolunteer` to safely map legacy/malformed docs (fallback keys + safe defaults).
  - Add a one-time repair routine in `ensureIndexesAndSeed` to backfill malformed volunteer docs (e.g., `"undefined"` strings, missing availability/district/name) to valid values.
  - Ensure repaired `availability` always lands in valid enum set: `available | busy | offline`.
- Keep existing seeded baseline volunteers as fallback if collection is empty.

2) Make assignment policy match your choice (allow busy/offline)
- In `src/pages/Volunteers.tsx`:
  - Change selector source from “available only” to all volunteers.
  - Show status badge next to each option so dispatcher sees current availability before assigning.
  - Add warning microcopy (or toast confirmation flow) when assigning a busy/offline volunteer, but still allow action.
- In backend `create-assignment`, keep dispatch behavior deterministic:
  - Assigned volunteer is set to `busy` after successful assignment (already present; retain).

3) Improve professional UX states and safeguards
- In `src/pages/Volunteers.tsx` add:
  - Loading/skeleton state for volunteers/incidents/assignments queries.
  - Empty states for roster and assignment board.
  - Stronger button disabled logic (no volunteer selected, mutation pending).
  - Immediate-save status update toasts for success/failure (as requested).
  - Clear duplicate-assignment error message (already partly present; keep and standardize).

4) Remove ref warnings and align UI primitives
- Convert `src/components/ui/badge.tsx` to `React.forwardRef` (shadcn-standard pattern) to eliminate ref warnings and improve compatibility.
- Verify Select/Badge usage patterns remain consistent with shadcn primitives and no invalid `ref` forwarding warnings remain in `/volunteers`.

5) Data + UI regression hardening
- Confirm `AppShell` counters become accurate after data repair:
  - Available volunteers > 0 (where expected),
  - Open assignments updates correctly after assignment and completion.
- Ensure assignment status lifecycle still works:
  - `assigned/en_route/on_site` keeps volunteer busy,
  - `completed` returns volunteer to available (existing backend behavior preserved).

Validation checklist
- Roster shows real names, districts, skills, valid availability labels (no `"undefined"` text).
- Incident cards allow assigning any volunteer (including busy/offline) with clear status visibility.
- “SMS alert sent to …” toast appears only on successful assignment.
- Status updates save immediately and show result feedback.
- No console warnings about refs from Volunteers page interactions.
- End-to-end flow on `/volunteers` works across desktop viewport (1000px) and mobile/tablet breakpoints.
