
Goal: Upgrade the main Dashboard (`src/pages/Index.tsx`) to show live operational counters and a full priority-sorted incident feed, using existing realtime invalidation from `useCivRescueData`.

Implementation plan

1) Align KPI definitions to requested metrics
- Replace current KPI set with:
  - Total Incidents = `incidents.data.length`
  - Critical Incidents = incidents where `severity === "critical"` and not resolved
  - Dispatched Teams = assignments where `status !== "completed"`
  - Resolved Incidents = incidents where `status === "resolved"`
- Keep counters reactive via existing React Query data + realtime event invalidations (already wired through `civrescue_events`).

2) Rework dashboard layout for command-center summary + feed
- Keep top KPI cards (4-up responsive grid).
- Replace “District Resource Pressure” side panel with an “All Incidents by Priority” feed section.
- Feed should render all incidents sorted descending by `priority_score` (with deterministic tie-breaker like newest `created_at` first).

3) Build incident feed card UI (per requirements)
- For each incident card show:
  - Location: district (and code if available)
  - Type: incident type
  - Severity badge (existing `severityClass` + `severityLabel`)
  - People count: `affected_estimate`
  - Status badge/text (reported/active/contained/resolved)
- Preserve existing design language (`Card`, `Badge`, muted borders/backgrounds).

4) Add status visual mapping
- Extend `src/components/civrescue/status.ts` with an incident status style map (similar to severity/availability maps).
- Use this map in dashboard feed so status is visually scannable.

5) Improve dashboard loading/empty/error behavior
- Add graceful states in `Index.tsx`:
  - Loading skeleton or lightweight placeholders while queries load.
  - Empty-state message if no incidents exist.
  - Non-blocking error state if incident fetch fails.
- Ensure UI still renders KPIs/feed structure even when one dataset is temporarily unavailable.

6) Keep live updates instant without extra backend work
- Reuse current `useCivRescue` hook and query invalidation flow.
- No database schema changes needed.
- No backend function changes needed for this dashboard scope.

Technical details
- Primary file: `src/pages/Index.tsx` (main refactor).
- Supporting file: `src/components/civrescue/status.ts` (add incident-status class map).
- Data source remains the same (`useCivRescue` context from `useCivRescueData`).
- Sorting expression for feed: `sort((a,b) => b.priority_score - a.priority_score || Date.parse(b.created_at)-Date.parse(a.created_at))`.
- This is frontend-only; existing realtime signal bus already keeps counters/feed live.
