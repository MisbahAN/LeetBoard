## Objective
- Mirror the landing page "University Standing" podium on `/university-standings`, keeping styles synced.
- Show top 3 in a podium component; remaining schools appear in a narrower stacked list centered below.
- Fix record-holder accordion so expanding one entry does not auto-expand the rest.

## Shared Components & Styling
- Extract the landing podium markup/styles into `frontend/src/components/standings/` as:
  - `UniversityPodium.tsx`: accepts `entries` (top 3), `onSelect`, `expandedId`; aligns heights `[second, first, third]`.
  - `StandingCard.tsx`: base stacked-card presentation with rank, logo, stats, CTA slot, width prop.
- Move SCSS/CSS to colocated module file; import shared color tokens/animations where possible.
- Ensure both landing preview and `/university-standings` import these components, preventing drift when styling updates occur.

## /university-standings Layout
- `UniversityStandingsPage` fetches standings, sorts by rank, slices `[0..2]` for podium and `[3..]` for stack.
- Podium renders first with margin-bottom and responsive behavior identical to landing preview (mobile collapses to single column).
- Below, render stacked list centered under podium, using `StandingCard` with `max-width` narrower than existing cards and consistent gutter spacing.

## Interaction & State
- Maintain `expandedUniversityId` state in the page component.
- Pass `expanded` and `onToggle(id)` props to podium cards and stacked cards individually.
- Update `StandingCard` accordion logic to rely only on its `expanded` prop so clicking one card toggles only that id.
- Ensure CTA buttons and actions function the same after refactor by forwarding handlers.
- Add regression tests or Storybook entries (if available) for podium + stack and card toggling.
