
Goal: Remove the global downward shift/empty top gap across all pages and keep routing/scroll behavior stable.

1) Fix the root layout structure in `src/components/civrescue/AppShell.tsx`
- Root cause: `SidebarProvider` already renders a flex wrapper for `Sidebar` + `SidebarInset`, but they are currently wrapped inside an extra `<div>`.  
- Effect: the sidebar gap element (`h-svh`) sits in normal document flow and pushes main content down by ~1 viewport height.
- Change:
  - Remove the inner wrapper `<div className="min-h-screen w-full bg-background">...</div>`.
  - Make `CivRescueSidebar` and `SidebarInset` direct children of `SidebarProvider`.
  - Move any needed classes (`min-h-screen`, `w-full`, `bg-background`) onto `SidebarProvider` via `className`.

2) Keep the header/content frame consistent
- Preserve current structure inside `SidebarInset`:
  - sticky header (`h-14`)
  - main content area below it
- Ensure the main container remains:
  - `min-h-[calc(100svh-3.5rem)]` (or equivalent)
  - no accidental top margin/padding additions beyond intended route spacing.

3) Simplify scroll-reset logic to avoid layout side effects (`src/App.tsx`)
- Keep route-change reset, but ensure it only resets scroll and does not fight layout:
  - Keep `window.scrollTo(0, 0)` on pathname change.
  - Keep `.ops-scroll-root.scrollTop = 0` only if that element is truly scrollable.
- If needed, guard scroll reset with existence + overflow check to avoid unnecessary forced jumps.

4) Regression verification (all routes)
- Validate visually on:
  - `/` Dashboard
  - `/live-map`
  - `/report-incident`
  - `/volunteers`
- Confirm:
  - No empty space above header/content.
  - Header appears at top immediately.
  - Sidebar and content align horizontally.
  - Route switches do not reintroduce vertical offset.

5) Stability check
- Run build/type checks to ensure zero runtime errors.
- Confirm no reintroduction of the prior `Component is not a function` issue from navigation/sidebar rendering paths.
