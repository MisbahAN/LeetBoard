# University Standings Landing Page Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add University Standings preview section to landing page with navbar dropdown navigation.

**Architecture:** Create new preview section component with podium-style top 3 display and record holder cards. Update navbar with Features dropdown for scroll-to-section behavior and standalone Universities link for full page navigation. Reuse existing RecordCard component in collapsed state.

**Tech Stack:** React 18, TypeScript, Firebase Firestore, shadcn/ui, React Router, Lucide icons

---

## Task 1: Update Navbar with Features Dropdown

**Files:**
- Modify: `frontend/src/components/AppNavbar.tsx`

**Step 1: Read current AppNavbar implementation**

Read the file to understand current structure and imports.

**Step 2: Add Features dropdown with scroll behavior**

Update the navbar to include:
- Features dropdown menu with three options: Leaderboard, Universities, Rooms
- Each dropdown option scrolls to corresponding section on landing page
- Standalone "Universities" link that navigates to `/university-standings`
- Navigation structure: `[Logo] → [Features ▾] → [Universities] → [Auth Buttons]`

Import needed components from shadcn/ui:
```typescript
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
```

Add scroll handler function:
```typescript
const scrollToSection = (sectionId: string) => {
  const element = document.getElementById(sectionId);
  if (element) {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};
```

Replace individual Leaderboard/Rooms links with Features dropdown:
```typescript
<NavigationMenu>
  <NavigationMenuList>
    <NavigationMenuItem>
      <NavigationMenuTrigger className="text-sm font-medium">
        Features
      </NavigationMenuTrigger>
      <NavigationMenuContent>
        <ul className="grid w-[200px] gap-2 p-2">
          <li>
            <NavigationMenuLink asChild>
              <button
                onClick={() => scrollToSection('public-leaderboard')}
                className="block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground w-full text-left"
              >
                <div className="text-sm font-medium leading-none">Leaderboard</div>
                <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                  View student rankings
                </p>
              </button>
            </NavigationMenuLink>
          </li>
          <li>
            <NavigationMenuLink asChild>
              <button
                onClick={() => scrollToSection('university-standings-preview')}
                className="block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground w-full text-left"
              >
                <div className="text-sm font-medium leading-none">Universities</div>
                <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                  University standings
                </p>
              </button>
            </NavigationMenuLink>
          </li>
          <li>
            <NavigationMenuLink asChild>
              <button
                onClick={() => scrollToSection('private-rooms')}
                className="block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground w-full text-left"
              >
                <div className="text-sm font-medium leading-none">Rooms</div>
                <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                  Coming soon
                </p>
              </button>
            </NavigationMenuLink>
          </li>
        </ul>
      </NavigationMenuContent>
    </NavigationMenuItem>
  </NavigationMenuList>
</NavigationMenu>

<Link
  to="/university-standings"
  className="text-sm font-medium transition-colors hover:text-primary"
>
  Universities
</Link>
```

**Step 3: Test navbar in development**

Run: `npm run dev`
Expected:
- Features dropdown appears with 3 options
- Clicking dropdown items scrolls to sections on landing page
- Standalone Universities link navigates to `/university-standings`
- Mobile responsive behavior works correctly

**Step 4: Commit navbar changes**

```bash
git add frontend/src/components/AppNavbar.tsx
git commit -m "feat: add Features dropdown to navbar #119"
```

---

## Task 2: Create UniversityStandingsPreviewSection Component

**Files:**
- Create: `frontend/src/components/landing/UniversityStandingsPreviewSection.tsx`

**Step 1: Create component file with imports**

```typescript
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Trophy, ArrowRight } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import RecordCard from "@/components/universityStandings/RecordCard";

interface UniversityStanding {
  rank: number;
  universityName: string;
  universityLogo: string;
  totalSolved: number;
  activeStudents: number;
  totalLast30: number;
  avgPerUser: number;
}

interface RecordHolder {
  universityName: string;
  universityLogo: string;
  value: number;
  studentName: string;
}
```

**Step 2: Add data fetching logic**

```typescript
const UniversityStandingsPreviewSection = () => {
  const navigate = useNavigate();
  const [topUniversities, setTopUniversities] = useState<UniversityStanding[]>([]);
  const [records, setRecords] = useState<{
    longestStreak: RecordHolder | null;
    currentStreak: RecordHolder | null;
    totalSolved: RecordHolder | null;
  }>({
    longestStreak: null,
    currentStreak: null,
    totalSolved: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch top 3 universities
        const cacheDoc = await getDoc(
          doc(db, "universityStandingsCache", "main-totalSolved")
        );

        if (cacheDoc.exists()) {
          const data = cacheDoc.data();
          const universities = data?.standings || [];
          setTopUniversities(universities.slice(0, 3));

          // Extract records
          if (data?.records) {
            setRecords({
              longestStreak: data.records.longestStreak || null,
              currentStreak: data.records.currentStreak || null,
              totalSolved: data.records.totalSolved || null,
            });
          }
        }
      } catch (err) {
        console.error("Error fetching university standings preview:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);
```

**Step 3: Add podium rendering logic**

```typescript
  const getPodiumPosition = (rank: number) => {
    if (rank === 1) return { order: 2, height: "h-48", bgColor: "bg-primary/10" };
    if (rank === 2) return { order: 1, height: "h-40", bgColor: "bg-muted" };
    if (rank === 3) return { order: 3, height: "h-32", bgColor: "bg-medium/10" };
    return { order: rank, height: "h-24", bgColor: "bg-background" };
  };

  const getTrophyColor = (rank: number) => {
    if (rank === 1) return "text-primary";
    if (rank === 2) return "text-muted-foreground";
    if (rank === 3) return "text-medium";
    return "text-muted-foreground";
  };
```

**Step 4: Add component JSX structure**

```typescript
  return (
    <section id="university-standings-preview" className="py-20 px-4 bg-background">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">
            university standings
          </h2>
          <p className="text-muted-foreground">
            See which universities dominate the leaderboards
          </p>
        </div>

        {loading ? (
          <div className="text-center py-12 text-muted-foreground">
            Loading standings...
          </div>
        ) : (
          <>
            {/* Podium Display */}
            <div className="mb-16">
              <h3 className="text-xl font-semibold text-center mb-8">Top 3 Universities</h3>
              <div className="flex items-end justify-center gap-4 md:gap-8">
                {topUniversities.map((university) => {
                  const { order, height, bgColor } = getPodiumPosition(university.rank);

                  return (
                    <div
                      key={university.rank}
                      className="flex flex-col items-center"
                      style={{ order }}
                    >
                      {/* Trophy Icon */}
                      <Trophy className={`w-8 h-8 mb-2 ${getTrophyColor(university.rank)}`} />

                      {/* University Info */}
                      <div className={`${height} ${bgColor} rounded-t-xl border border-border p-4 flex flex-col items-center justify-center w-32 md:w-40`}>
                        <img
                          src={university.universityLogo}
                          alt={university.universityName}
                          className="w-12 h-12 object-contain mb-2"
                        />
                        <p className="text-sm font-medium text-center line-clamp-2 mb-2">
                          {university.universityName}
                        </p>
                        <p className="text-2xl font-bold text-primary">
                          {university.totalSolved.toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground">Total Solved</p>
                      </div>

                      {/* Rank Number */}
                      <div className="bg-background-secondary border border-border border-t-0 rounded-b-xl px-4 py-2 w-32 md:w-40 text-center">
                        <span className="text-lg font-bold">#{university.rank}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Record Holder Cards */}
            <div className="mb-12">
              <h3 className="text-xl font-semibold text-center mb-8">Record Holders</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {records.longestStreak && (
                  <RecordCard
                    title="Longest Streak"
                    value={records.longestStreak.value}
                    universityName={records.longestStreak.universityName}
                    universityLogo={records.longestStreak.universityLogo}
                    studentName={records.longestStreak.studentName}
                    metric="days"
                    expandedContent={null}
                  />
                )}
                {records.currentStreak && (
                  <RecordCard
                    title="Current Streak"
                    value={records.currentStreak.value}
                    universityName={records.currentStreak.universityName}
                    universityLogo={records.currentStreak.universityLogo}
                    studentName={records.currentStreak.studentName}
                    metric="days"
                    expandedContent={null}
                  />
                )}
                {records.totalSolved && (
                  <RecordCard
                    title="Total Solved"
                    value={records.totalSolved.value}
                    universityName={records.totalSolved.universityName}
                    universityLogo={records.totalSolved.universityLogo}
                    studentName={records.totalSolved.studentName}
                    metric="problems"
                    expandedContent={null}
                  />
                )}
              </div>
            </div>

            {/* CTA Button */}
            <div className="text-center">
              <Button
                onClick={() => navigate("/university-standings")}
                size="lg"
                className="gap-2"
              >
                View Full Standings
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default UniversityStandingsPreviewSection;
```

**Step 5: Verify component exports**

Ensure the file ends with the export statement shown above.

**Step 6: Test component in isolation**

Run: `npm run dev`
Navigate to landing page and verify:
- Podium shows 2-1-3 arrangement (2nd on left, 1st center elevated, 3rd on right)
- Trophy icons show correct colors (gold/primary for 1st, gray for 2nd, bronze/medium for 3rd)
- Record cards render in collapsed state
- CTA button navigates to `/university-standings`
- Mobile responsive layout stacks properly

**Step 7: Commit component**

```bash
git add frontend/src/components/landing/UniversityStandingsPreviewSection.tsx
git commit -m "feat: create university standings preview section #119"
```

---

## Task 3: Update Landing Page with Preview Section

**Files:**
- Modify: `frontend/src/pages/Index.tsx`

**Step 1: Add import for new component**

```typescript
import UniversityStandingsPreviewSection from "@/components/landing/UniversityStandingsPreviewSection";
```

**Step 2: Insert preview section in correct position**

Update the return JSX to include the new section between PublicLeaderboardSection and PrivateRoomsSection:

```typescript
return (
  <div className="min-h-screen bg-background">
    <AppNavbar />
    <HeroSection isLoggedIn={!!user} />
    <UniversitiesSection />
    <FeaturesSection />
    <PublicLeaderboardSection />
    <UniversityStandingsPreviewSection />
    <PrivateRoomsSection />
    <Footer />
  </div>
);
```

**Step 3: Test landing page flow**

Run: `npm run dev`
Navigate to landing page and verify:
- All sections appear in correct order
- Smooth scrolling works from Features dropdown
- No layout issues or overlapping sections
- Loading states work correctly

**Step 4: Commit landing page update**

```bash
git add frontend/src/pages/Index.tsx
git commit -m "feat: add university standings to landing page #119"
```

---

## Task 4: Verify RecordCard Collapsed Behavior

**Files:**
- Read: `frontend/src/components/universityStandings/RecordCard.tsx`

**Step 1: Review RecordCard component**

Read the file to verify:
- Component accepts `expandedContent` prop
- When `expandedContent` is null, card renders in collapsed state
- Collapsed state shows: icon, title, large value, university info, student name
- No expand button shows when `expandedContent` is null

**Step 2: Test collapsed rendering**

Run: `npm run dev`
Verify on landing page:
- All three record cards show in collapsed state
- No expand buttons visible
- All data displays correctly
- Cards are responsive

**Step 3: Document if changes needed**

If RecordCard requires modifications to support collapsed-only state:
- Document needed changes
- Update RecordCard component
- Test thoroughly
- Commit separately with message: "fix: ensure RecordCard supports collapsed state #119"

---

## Task 5: Test Full Navigation Flow

**Files:**
- Test: Full application navigation

**Step 1: Test Features dropdown navigation**

1. Start on landing page
2. Click "Features" in navbar
3. Click "Leaderboard" - should scroll to public leaderboard section
4. Click "Features" again
5. Click "Universities" - should scroll to university standings preview
6. Click "Features" again
7. Click "Rooms" - should scroll to private rooms section

Expected: All scroll behaviors work smoothly

**Step 2: Test Universities standalone link**

1. Click "Universities" in main navbar (not dropdown)
2. Should navigate to `/university-standings` page
3. Verify full page loads correctly

Expected: Navigation works, full standings page displays

**Step 3: Test CTA button**

1. On landing page, scroll to university standings preview
2. Click "View Full Standings" button
3. Should navigate to `/university-standings` page

Expected: Button navigates correctly

**Step 4: Test mobile responsive behavior**

1. Resize browser to mobile width
2. Verify navbar collapses appropriately
3. Verify Features dropdown works on mobile
4. Verify podium stacks vertically on mobile
5. Verify record cards stack properly

Expected: All responsive behaviors work correctly

**Step 5: Test with empty data**

Clear browser cache or test with empty Firestore cache:
- Verify loading state shows
- Verify empty state handles gracefully
- No console errors

Expected: Graceful handling of missing data

---

## Task 6: Run Linter and Fix Issues

**Files:**
- All modified files

**Step 1: Run linter**

```bash
npm run lint
```

Expected: Check for any linting errors or warnings

**Step 2: Fix linting issues**

Address any issues found:
- Unused imports
- Type errors
- Missing keys in map operations
- Console statements
- Accessibility issues

**Step 3: Run build check**

```bash
npm run build
```

Expected: Build succeeds without errors

**Step 4: Commit lint fixes if needed**

```bash
git add .
git commit -m "fix: resolve lint and build errors #119"
```

---

## Task 7: Manual Testing and Polish

**Files:**
- All implemented components

**Step 1: Cross-browser testing**

Test in:
- Chrome
- Firefox
- Safari (if on macOS)

Verify:
- Dropdown works in all browsers
- Smooth scrolling works
- Podium renders correctly
- No visual glitches

**Step 2: Performance check**

Open DevTools and check:
- Network tab for unnecessary requests
- Console for errors or warnings
- Performance tab for layout shifts

**Step 3: Accessibility check**

Verify:
- Keyboard navigation works (Tab through dropdown)
- Focus states are visible
- Screen reader announcements make sense
- Color contrast meets WCAG standards

**Step 4: Visual polish**

Check:
- Spacing is consistent
- Typography is readable
- Colors match design system
- Animations are smooth

**Step 5: Document any issues found**

If issues found, fix them and commit:
```bash
git add .
git commit -m "fix: polish university standings preview #119"
```

---

## Task 8: Final Verification

**Files:**
- All modified files

**Step 1: Review all changes**

```bash
git log --oneline -n 10
git diff main
```

Verify:
- All commits follow 7-10 word format
- All commits include issue #119
- No "Generated by Claude Code" in commits
- No unnecessary changes included

**Step 2: Test complete user flow**

1. Visit landing page as new user
2. Navigate through all sections via dropdown
3. View university standings preview
4. Click through to full standings
5. Return to landing page
6. Verify all interactions work smoothly

**Step 3: Verify Firestore reads**

Check that:
- Frontend only reads from Firestore (never writes)
- Correct collection and document IDs used
- Proper error handling for failed reads
- Security rules allow public read access

**Step 4: Check production readiness**

Ensure:
- No console.log statements in production code
- No hardcoded test data
- Environment variables properly configured
- All images/assets load correctly

**Step 5: Final commit if needed**

```bash
git add .
git commit -m "chore: final cleanup for landing page #119"
```

---

## Completion Checklist

- [ ] Navbar has Features dropdown with scroll-to-section
- [ ] Navbar has standalone Universities link to full page
- [ ] UniversityStandingsPreviewSection component created
- [ ] Podium shows top 3 in 2-1-3 arrangement
- [ ] Trophy icons with correct colors
- [ ] Three record holder cards in collapsed state
- [ ] CTA button navigates to full standings
- [ ] Preview section placed between leaderboard and rooms
- [ ] All navigation and scrolling works
- [ ] Mobile responsive design verified
- [ ] No linting or build errors
- [ ] All commits follow format rules
- [ ] Manual testing completed across browsers
- [ ] Accessibility verified
- [ ] Performance checked

---

## Reference

- **Data Source**: `universityStandingsCache/main-totalSolved`
- **Section IDs**: `#public-leaderboard`, `#university-standings-preview`, `#private-rooms`
- **Routes**: `/` (landing), `/university-standings` (full page)
- **Components Reused**: `RecordCard` from `universityStandings` directory
- **Issue**: #119
