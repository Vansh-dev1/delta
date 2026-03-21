
CivRescue v1 plan (India Disaster Emergency Coordination Platform)

1) Product framing
- Build a dark “command center” web app focused on fast situational awareness and dispatch decisions.
- Navigation via left sidebar with 4 primary routes:
  - Dashboard
  - Live Map (Gujarat)
  - Report Incident
  - Volunteers

2) Global UX and layout
- Persistent professional ops layout:
  - Collapsible sidebar with clear active-route highlighting
  - Top utility bar for global status (active incidents, volunteers available, last sync)
- Dense but readable data presentation (cards + tables + status chips).
- Consistent severity/status color system across all pages (e.g., Critical/High/Medium/Low).

3) Dashboard page
- Mission control summary at a glance:
  - KPI cards: Active incidents, Critical incidents, Volunteers available, Ongoing assignments
  - Incident trend snapshot (recent 24h)
  - Priority incident queue (top urgent incidents)
  - Resource pressure panel (districts with highest load)
- Real-time behavior:
  - Dashboard auto-updates instantly when incidents/assignments change.

4) Live Map page (Gujarat, interactive ops map)
- Gujarat-centered map with district-level context.
- Incident markers with severity-based visual cues.
- Core interactions:
  - Filter by severity, type, and status
  - Click marker to open incident details panel
  - Quick actions from panel (view full incident, assign volunteer, update status)
- Real-time behavior:
  - New incidents and status changes appear immediately without refresh.

5) Report Incident page (validated triage flow)
- Structured incident intake form with required validation.
- Triage-focused fields:
  - Incident type, severity, district/location, affected estimate, description, contact, attachments (if included)
- Validation + triage:
  - Required fields and quality checks before submit
  - Priority score/triage result shown before final submission
- On submit:
  - Incident is created as active and reflected instantly on Dashboard + Live Map.

6) Volunteers page
- Two main work areas:
  - Roster + Profiles: name, skills, district, availability, contact status
  - Assignment Board: unassigned vs assigned incidents and volunteer allocations
- Core actions:
  - Filter volunteers by district/skill/availability
  - Assign volunteer(s) to incident
  - Update assignment state (assigned, en route, on site, completed)
- Real-time behavior:
  - Assignment updates instantly reflected across Volunteers, Dashboard, and Map.

7) Data and state behavior (v1 scope)
- No authentication in this phase.
- Persistent backend for incidents, volunteers, and assignments.
- Real-time subscriptions enabled so all operational pages stay in sync live.

8) Delivery sequence
- Step 1: App shell + dark command-center theme + sidebar routing
- Step 2: Dashboard with live KPI/priority queue
- Step 3: Gujarat interactive map + filters + incident detail actions
- Step 4: Report Incident validated triage workflow
- Step 5: Volunteers roster + assignment board + cross-page real-time sync
- Step 6: UX polish (loading/empty/error states, responsive behavior at tablet/desktop widths)
