
1) Replace the current pseudo-map with a real Leaflet map on `src/pages/LiveMap.tsx`
- Keep the route `/live-map` and existing page shell/card layout.
- Render an OpenStreetMap base map using `react-leaflet`.
- Center on Gujarat (`[22.2587, 71.1924]`) with sensible zoom and Gujarat-ish bounds to keep users focused on the state.

2) Add map dependencies and required styles
- Add `leaflet` + `react-leaflet` packages.
- Import Leaflet CSS once at app entry (preferred) so tile/popup/marker styles load consistently.
- Add a small local style block/file for custom severity pin classes and selected-pin emphasis.

3) Plot all incidents as clickable pins with severity-based colors
- Use `incidents.data` from `useCivRescue()` as the single source.
- Create custom marker icons (or `CircleMarker`) mapped to existing severity palette:
  - critical, high, medium, low.
- Keep current filtering behavior (severity/status/type) and apply it before rendering markers.
- Handle empty-state clearly when no incidents match filters.

4) Show incident details both in popup and side panel (your chosen UX)
- On marker click:
  - Open a compact popup with title, severity, district, and status.
  - Sync selected incident to the right-side details card.
- Keep right panel actions (status update + volunteer dispatch) so operations remain fast.

5) Preserve and harden real-time updates
- Reuse existing real-time flow in `use-civrescue.ts` (already invalidates incidents on `civrescue_events` inserts).
- Ensure map markers re-render immediately when incident data refreshes.
- If selected incident no longer exists after refresh/filter change, auto-select the first available incident.

6) Keep compatibility with existing status/assignment operations
- Do not change backend action contracts (`get-incidents`, `update-incident-status`, `create-assignment`).
- Continue using existing enums/classes (`severityClass`, labels, status options) for consistent colors/text across dashboard and map.

7) Validation checklist before shipping
- `/live-map` loads OSM tiles and starts centered on Gujarat.
- Pins render for all incidents; pin color matches severity.
- Clicking a pin opens popup and updates side panel details.
- New incident submitted from `/report-incident` appears on map without refresh (real-time path).
- Status updates and volunteer dispatch still work from the side panel.
- No runtime regressions on other routes (`/`, `/report-incident`, `/volunteers`).
