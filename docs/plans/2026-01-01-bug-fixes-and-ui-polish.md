# Bug Fixes and UI Polish Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix heatmap date filtering, add year selector, fix rooms carousel display, polish university section with logos, and update landing page CTA for logged-in users.

**Architecture:** Frontend-only changes to existing React components. No backend/API changes needed. Heatmap fix involves date filtering logic. Year selector adds dropdown UI and state management. Rooms carousel adjusts CSS transform calculations. Universities section updates to horizontal logo+name layout. Landing page adds conditional button text based on auth state.

**Tech Stack:** React 18, TypeScript, Tailwind CSS, Lucide icons, shadcn/ui components

---

## Task 1: Fix Heatmap Extra Day Bug (#85)

**Files:**
- Modify: `frontend/src/components/dashboard/SubmissionHeatmap.tsx:102-167`

**Step 1: Identify the root cause of extra day**

Read the current heatmap generation logic in `SubmissionHeatmap.tsx` lines 102-167.

The issue is in the week generation loop (line 122): `while (currentDate <= endDate || currentWeek.length > 0)`

This condition allows dates beyond `endDate` (Dec 31) to be added if `currentWeek.length > 0`, which causes future dates to appear.

**Step 2: Fix the date generation logic to filter future dates**

Modify `frontend/src/components/dashboard/SubmissionHeatmap.tsx`:

```typescript
// Generate the grid for the specified year
const { weeks, monthLabels, totalSubmissions } = useMemo(() => {
  const result: DayCell[][] = [];
  const labels: { month: string; weekIndex: number }[] = [];
  let total = 0;

  // Start from January 1st of the year
  const startDate = new Date(year, 0, 1);
  // End at December 31st OR today (whichever is earlier)
  const endOfYear = new Date(year, 11, 31);
  const today = new Date();
  today.setHours(23, 59, 59, 999); // End of today
  const endDate = endOfYear < today ? endOfYear : today;

  // Adjust start to the Sunday of that week
  const startDayOfWeek = startDate.getDay();
  const adjustedStart = new Date(startDate);
  adjustedStart.setDate(adjustedStart.getDate() - startDayOfWeek);

  let currentWeek: DayCell[] = [];
  const currentDate = new Date(adjustedStart);
  let lastMonth = -1;

  // Generate all weeks until we pass the end date
  while (currentDate <= endDate) {
    const dateStr = currentDate.toISOString().split("T")[0];
    const count = normalizedCalendar[dateStr] || 0;
    const isCurrentYear = currentDate.getFullYear() === year;
    const isFutureDate = currentDate > today;

    // Only add to total if current year and not future
    if (isCurrentYear && !isFutureDate) {
      total += count;
    }

    // Track month changes for labels (only for current year, non-future dates)
    if (isCurrentYear && !isFutureDate && currentDate.getMonth() !== lastMonth) {
      labels.push({
        month: MONTHS[currentDate.getMonth()],
        weekIndex: result.length,
      });
      lastMonth = currentDate.getMonth();
    }

    currentWeek.push({
      date: new Date(currentDate),
      dateStr,
      count: isFutureDate ? 0 : count, // Zero out future dates
      isCurrentYear: isCurrentYear && !isFutureDate,
    });

    // Complete week
    if (currentWeek.length === 7) {
      result.push(currentWeek);
      currentWeek = [];
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  // Push any remaining days to complete the last week
  if (currentWeek.length > 0) {
    // Fill remaining days with empty cells to complete the week
    while (currentWeek.length < 7) {
      const dateStr = currentDate.toISOString().split("T")[0];
      currentWeek.push({
        date: new Date(currentDate),
        dateStr,
        count: 0,
        isCurrentYear: false, // Mark as not current year to render transparent
      });
      currentDate.setDate(currentDate.getDate() + 1);
    }
    result.push(currentWeek);
  }

  return { weeks: result, monthLabels: labels, totalSubmissions: total };
}, [year, normalizedCalendar]);
```

**Step 3: Test the heatmap fix**

Run: `cd frontend && npm run dev`

Actions:
1. Navigate to `/dashboard` (must be logged in and LeetCode verified)
2. Check today's date on the heatmap
3. Verify no future dates are shown with green color
4. Verify no extra empty cells beyond this week
5. Check that the grid ends cleanly

Expected: Heatmap shows only up to today, no future dates highlighted

**Step 4: Commit heatmap fix**

```bash
git add frontend/src/components/dashboard/SubmissionHeatmap.tsx
git commit -m "fix: filter future dates from heatmap #85"
```

---

## Task 2: Add Year Selector to Heatmap (#89)

**Files:**
- Modify: `frontend/src/components/dashboard/SubmissionHeatmap.tsx:17-24,91-210`
- Modify: `frontend/src/pages/Dashboard.tsx:127-128,377-388`

**Step 1: Add year state and selector UI to SubmissionHeatmap**

Modify `frontend/src/components/dashboard/SubmissionHeatmap.tsx`:

```typescript
import { useMemo, useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Flame, Trophy } from "lucide-react";

/**
 * Props for the SubmissionHeatmap component
 *
 * @param submissionCalendar - Record where keys are unix timestamps (in seconds)
 *                              or date strings (YYYY-MM-DD), values are submission counts
 * @param year - The current year (default display year)
 * @param availableYears - Array of years with data available
 * @param streak - Optional streak information to display alongside the heatmap
 * @param onYearChange - Optional callback when year changes
 */
interface SubmissionHeatmapProps {
  submissionCalendar?: Record<string, number>;
  year: number;
  availableYears?: number[];
  streak?: {
    currentStreak: number;
    longestStreak: number;
  };
  onYearChange?: (year: number) => void;
}
```

**Step 2: Add year selection state and generate available years**

Add at the top of the component function (after line 91):

```typescript
const SubmissionHeatmap = ({ submissionCalendar, year, availableYears, streak, onYearChange }: SubmissionHeatmapProps) => {
  // Local state for selected year
  const [selectedYear, setSelectedYear] = useState(year);

  // Generate available years if not provided
  // Default: current year and up to 3 previous years (if data exists)
  const yearsToShow = useMemo(() => {
    if (availableYears && availableYears.length > 0) {
      return availableYears.sort((a, b) => b - a); // Descending order
    }

    // Extract years from calendar data
    if (!submissionCalendar || Object.keys(submissionCalendar).length === 0) {
      return [year]; // Only current year if no data
    }

    const years = new Set<number>();
    Object.keys(submissionCalendar).forEach((key) => {
      let date: Date;
      if (/^\d{10}$/.test(key)) {
        date = new Date(parseInt(key, 10) * 1000);
      } else if (/^\d{13}$/.test(key)) {
        date = new Date(parseInt(key, 10));
      } else {
        date = new Date(key);
      }
      if (!isNaN(date.getTime())) {
        years.add(date.getFullYear());
      }
    });

    return Array.from(years).sort((a, b) => b - a); // Descending
  }, [submissionCalendar, availableYears, year]);

  // Handle year change
  const handleYearChange = (newYear: string) => {
    const yearNum = parseInt(newYear, 10);
    setSelectedYear(yearNum);
    if (onYearChange) {
      onYearChange(yearNum);
    }
  };

  // Use selectedYear for rendering
  const displayYear = selectedYear;

  // Check if we have any data
  const hasData = submissionCalendar && Object.keys(submissionCalendar).length > 0;
```

**Step 3: Update header to show year selector and viewing label**

Replace the header section (lines 186-210) with:

```typescript
return (
  <div className="bg-card rounded-xl border border-border p-5">
    {/* Header */}
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-4">
        <h3 className="text-sm text-muted-foreground">activity</h3>
        {displayYear !== year && (
          <span className="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary font-medium">
            Viewing {displayYear}
          </span>
        )}
        <span className="text-xs text-muted-foreground">
          {totalSubmissions} submissions in {displayYear}
        </span>
      </div>

      <div className="flex items-center gap-4">
        {/* Optional streak display - only show for current year */}
        {streak && displayYear === year && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium">{streak.currentStreak}</span>
              <span className="text-xs text-muted-foreground">day streak</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">{streak.longestStreak}</span>
              <span className="text-xs text-muted-foreground">longest</span>
            </div>
          </div>
        )}

        {/* Year selector - only show if multiple years available */}
        {yearsToShow.length > 1 && (
          <Select value={selectedYear.toString()} onValueChange={handleYearChange}>
            <SelectTrigger className="w-[100px] h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearsToShow.map((y) => (
                <SelectItem key={y} value={y.toString()}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    </div>

    {/* Rest of heatmap grid... */}
```

**Step 4: Update useMemo dependency to use displayYear**

Change line 102 from `const { weeks, monthLabels, totalSubmissions } = useMemo(() => {` dependency:

```typescript
}, [displayYear, normalizedCalendar]);
```

And update all references to `year` inside the useMemo to use `displayYear`.

**Step 5: Update Dashboard to handle year changes**

Modify `frontend/src/pages/Dashboard.tsx`:

Add state for selected year:

```typescript
const Dashboard = () => {
  const { user, userProfile } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<UserProfile | null>(null);
  const [calendarData, setCalendarData] = useState<UserCalendar | null>(null);
  const [badgesData, setBadgesData] = useState<UserBadge | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedHeatmapYear, setSelectedHeatmapYear] = useState<number>(new Date().getFullYear());

  const currentYear = new Date().getFullYear();
  const isVerified = userProfile?.leetcodeVerified || false;
  const leetcodeUsername = userProfile?.leetcodeUsername;
```

Add handler and fetch logic for year changes:

```typescript
// Fetch calendar data for a specific year
const fetchCalendarForYear = async (year: number) => {
  if (!leetcodeUsername) return;

  try {
    const getDashboard = httpsCallable(functions, "getDashboardData");
    const result = await getDashboard({ year });
    const data = result.data as {
      profile: UserProfile | null;
      calendar: UserCalendar | null;
      badges: UserBadge | null;
    };

    // Only update calendar data, keep other data unchanged
    setCalendarData(data.calendar);
  } catch (error) {
    console.error("Error fetching calendar for year:", year, error);
  }
};

const handleYearChange = async (year: number) => {
  setSelectedHeatmapYear(year);
  if (year !== currentYear) {
    await fetchCalendarForYear(year);
  } else {
    // Re-fetch current year data (already cached)
    await fetchCalendarForYear(currentYear);
  }
};
```

**Step 6: Pass year selector props to SubmissionHeatmap**

Update the SubmissionHeatmap component call (around line 377-388):

```typescript
{/* Activity Heatmap */}
<div className="relative">
  <SubmissionHeatmap
    submissionCalendar={convertCalendarData(calendarData?.submissionCalendar)}
    year={currentYear}
    streak={{
      currentStreak: calendarData?.streak?.currentStreak || 0,
      longestStreak: calendarData?.streak?.longestStreak || 0,
    }}
    onYearChange={handleYearChange}
  />
</div>
```

**Step 7: Test year selector**

Run: `cd frontend && npm run dev`

Actions:
1. Navigate to `/dashboard` (must be logged in and LeetCode verified)
2. Check for year dropdown in top-right of heatmap
3. Select a previous year (if available)
4. Verify "Viewing YYYY" label appears
5. Verify heatmap updates to show that year's data
6. Verify current year stats (streak, totals) remain unchanged
7. Switch back to current year
8. Verify "Viewing YYYY" label disappears

Expected: Year selector works, heatmap updates, stats stay current

**Step 8: Commit year selector**

```bash
git add frontend/src/components/dashboard/SubmissionHeatmap.tsx frontend/src/pages/Dashboard.tsx
git commit -m "feat: add year selector to heatmap #89"
```

---

## Task 3: Fix Rooms Preview Carousel (#86)

**Files:**
- Modify: `frontend/src/components/rooms/RoomsPreview.tsx:68-122,167-189`

**Step 1: Analyze current carousel layout**

The issue is in the card positioning logic (lines 72-107). Currently shows 5 cards with transform/scale, but cards are cut off on edges.

Goal: Show exactly 3 cards fully visible, no cut-off.

**Step 2: Simplify carousel to show only 3 cards**

Replace the entire RoomsPreview component with:

```typescript
import { Crown, Lock, Users, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, useRef } from "react";

// Mock data for multiple rooms
const mockRooms = [
  {
    id: 1,
    name: "CS Club Grinders",
    members: 12,
    code: "LB-A1C2",
    avatars: ["A", "B", "C", "D", "E"],
    leaderboard: [
      { name: "Alex", solved: 47, streak: 12 },
      { name: "Sarah", solved: 42, streak: 8 },
      { name: "Mike", solved: 38, streak: 15 },
    ],
  },
  {
    id: 2,
    name: "UW Grind Squad",
    members: 8,
    code: "LB-X7Y9",
    avatars: ["J", "K", "L", "M", "N"],
    leaderboard: [
      { name: "Jordan", solved: 52, streak: 18 },
      { name: "Kim", solved: 48, streak: 14 },
      { name: "Lee", solved: 45, streak: 10 },
    ],
  },
  {
    id: 3,
    name: "Late Night Coders",
    members: 15,
    code: "LB-M3N8",
    avatars: ["P", "Q", "R", "S", "T"],
    leaderboard: [
      { name: "Pat", solved: 63, streak: 22 },
      { name: "Quinn", solved: 58, streak: 19 },
      { name: "Riley", solved: 54, streak: 16 },
    ],
  },
  {
    id: 4,
    name: "Morning Hackers",
    members: 6,
    code: "LB-B4K9",
    avatars: ["U", "V", "W", "X", "Y"],
    leaderboard: [
      { name: "Uma", solved: 41, streak: 9 },
      { name: "Val", solved: 39, streak: 11 },
      { name: "Wade", solved: 36, streak: 7 },
    ],
  },
  {
    id: 5,
    name: "Weekend Warriors",
    members: 10,
    code: "LB-Z5P3",
    avatars: ["C", "D", "E", "F", "G"],
    leaderboard: [
      { name: "Zara", solved: 55, streak: 20 },
      { name: "Zion", solved: 51, streak: 17 },
      { name: "Zeke", solved: 49, streak: 13 },
    ],
  },
];

const RoomsPreview = () => {
  const [startIndex, setStartIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Show 3 cards at a time
  const visibleRooms = mockRooms.slice(startIndex, startIndex + 3);
  const canGoBack = startIndex > 0;
  const canGoForward = startIndex + 3 < mockRooms.length;

  const handlePrevious = () => {
    if (canGoBack) {
      setStartIndex(prev => prev - 1);
    }
  };

  const handleNext = () => {
    if (canGoForward) {
      setStartIndex(prev => prev + 1);
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="text-center mb-16">
        <div className="inline-flex items-center gap-2 justify-center mb-3">
          <span className="px-3 py-1 text-xs font-semibold uppercase tracking-wide rounded-full bg-primary/10 text-primary">
            Coming Soon
          </span>
          <span className="px-3 py-1 text-xs font-semibold uppercase tracking-wide rounded-full bg-muted text-muted-foreground">
            Preview
          </span>
        </div>
        <h2 className="text-2xl md:text-3xl font-bold mb-3">rooms</h2>
        <p className="text-muted-foreground">
          Private spaces for campus friends and clubs. Compete together as soon as rooms launch.
        </p>
      </div>

      {/* Carousel Container */}
      <div className="relative max-w-5xl mx-auto">
        {/* Navigation arrows */}
        {canGoBack && (
          <button
            onClick={handlePrevious}
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-12 z-50 w-10 h-10 rounded-full bg-card/80 backdrop-blur-sm border border-border flex items-center justify-center hover:bg-card transition-colors"
            aria-label="Previous room"
          >
            <ChevronLeft className="w-5 h-5 text-foreground" />
          </button>
        )}
        {canGoForward && (
          <button
            onClick={handleNext}
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-12 z-50 w-10 h-10 rounded-full bg-card/80 backdrop-blur-sm border border-border flex items-center justify-center hover:bg-card transition-colors"
            aria-label="Next room"
          >
            <ChevronRight className="w-5 h-5 text-foreground" />
          </button>
        )}

        {/* Cards container - show exactly 3 */}
        <div
          ref={containerRef}
          className="grid grid-cols-3 gap-6 py-12 px-4"
        >
          {visibleRooms.map((room) => (
            <div
              key={room.id}
              className="transition-all duration-300"
            >
              {/* Full detailed card for all 3 visible rooms */}
              <div className="bg-card/80 backdrop-blur-sm rounded-2xl border border-border/60 p-6 shadow-xl shadow-black/10 hover:shadow-2xl hover:shadow-black/20 transition-shadow">
                {/* Header */}
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center ring-1 ring-primary/20">
                      <Users className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-base flex items-center gap-2">
                        {room.name}
                        <Crown className="w-4 h-4 text-primary" />
                      </h3>
                      <span className="text-xs text-muted-foreground">{room.members} members</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-background/60 rounded-full text-xs text-muted-foreground border border-border/40">
                    <Lock className="w-3 h-3" />
                    {room.code}
                  </div>
                </div>

                {/* Member avatars */}
                <div className="flex items-center gap-2 mb-5">
                  <div className="flex -space-x-2">
                    {room.avatars.map((avatar, i) => (
                      <div
                        key={i}
                        className="w-8 h-8 rounded-full bg-muted border-2 border-card flex items-center justify-center text-xs font-medium"
                      >
                        {avatar}
                      </div>
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">+{room.members - 5} more</span>
                </div>

                {/* Leaderboard preview */}
                <div className="bg-background/40 backdrop-blur-sm rounded-xl p-4 border border-border/30">
                  <div className="text-xs font-medium text-muted-foreground mb-3 uppercase tracking-wide">
                    Room leaderboard
                  </div>
                  <div className="space-y-2.5">
                    {room.leaderboard.map((member, idx) => (
                      <div key={member.name} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-3">
                          <span className="text-muted-foreground w-4 font-medium">{idx + 1}</span>
                          <span className="font-medium">{member.name}</span>
                        </div>
                        <div className="flex items-center gap-4 text-muted-foreground text-xs">
                          <span className="font-medium">{member.solved} solved</span>
                          <span className="text-primary font-semibold flex items-center gap-1">
                            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                              <path d="M12.5 2C12.5 2 6 8.5 6 13.5C6 17.09 8.91 20 12.5 20C16.09 20 19 17.09 19 13.5C19 8.5 12.5 2 12.5 2ZM12.5 18C10.01 18 8 15.99 8 13.5C8 10.91 10.5 7.43 12.5 4.85C14.5 7.43 17 10.91 17 13.5C17 15.99 14.99 18 12.5 18ZM11.5 14.5C11.5 14.5 9 11.5 9 9.5C9 7.84 10.34 6.5 12 6.5C12.83 6.5 13.5 7.17 13.5 8V14.5H11.5Z" />
                            </svg>
                            {member.streak}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Dot indicators */}
        <div className="flex items-center justify-center gap-2 mt-8">
          {Array.from({ length: mockRooms.length - 2 }, (_, i) => (
            <button
              key={i}
              onClick={() => setStartIndex(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === startIndex
                  ? "w-8 bg-primary"
                  : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/50"
              }`}
              aria-label={`Go to page ${i + 1}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default RoomsPreview;
```

**Step 3: Test rooms carousel**

Run: `cd frontend && npm run dev`

Actions:
1. Navigate to `/` (landing page)
2. Scroll to rooms preview section
3. Verify exactly 3 room cards are fully visible
4. Verify no cut-off on left or right edges
5. Click left/right arrows to navigate
6. Verify smooth transitions
7. Verify dot indicators work

Expected: 3 cards fully visible, no cut-off, clean navigation

**Step 4: Commit carousel fix**

```bash
git add frontend/src/components/rooms/RoomsPreview.tsx
git commit -m "fix: show exactly 3 rooms in carousel #86"
```

---

## Task 4: Update Universities Section with Logos (#87)

**Files:**
- Modify: `frontend/src/components/landing/UniversitiesSection.tsx:1-70`
- Read: University logo paths already confirmed at `/public/university-logos/*.{png,jpeg,webp}`

**Step 1: Update UniversitiesSection to horizontal logo + name layout**

Replace entire `frontend/src/components/landing/UniversitiesSection.tsx`:

```typescript
const universities = [
  {
    name: "University of Alberta",
    logo: "/university-logos/ualberta.png",
  },
  {
    name: "University of Calgary",
    logo: "/university-logos/ucalgary.jpeg",
  },
  {
    name: "University of Waterloo",
    logo: "/university-logos/uwaterloo.webp",
  },
  {
    name: "University of Toronto",
    logo: "/university-logos/utoronto.png",
  },
  {
    name: "University of British Columbia",
    logo: "/university-logos/ubc.png",
  },
];

const UniversitiesSection = () => {
  return (
    <section className="py-24 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">verified students only</h2>
          <p className="text-muted-foreground text-lg">
            Your university email gets you in. Everyone else stays out.
          </p>
        </div>

        {/* Universities Grid - Horizontal Logo + Name */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-12">
          {universities.map((uni) => (
            <div
              key={uni.name}
              className="flex items-center gap-4 p-4 rounded-xl border border-border/40 bg-card/30 hover:bg-card/50 hover:border-border/60 transition-all"
            >
              {/* Logo */}
              <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-white/5 flex items-center justify-center">
                <img
                  src={uni.logo}
                  alt=""
                  className="w-full h-full object-contain"
                  loading="lazy"
                />
              </div>

              {/* Name */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground leading-tight">
                  {uni.name}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="text-center space-y-4">
          <button className="px-6 py-2.5 rounded-full border border-border/40 bg-background/40 hover:bg-background/60 hover:border-border/60 text-sm font-medium transition-all">
            Request your university
          </button>
          <p className="text-xs text-muted-foreground">
            New universities added based on demand
          </p>
        </div>
      </div>
    </section>
  );
};

export default UniversitiesSection;
```

**Step 2: Remove old CSS file if it exists**

Check if `frontend/src/components/landing/UniversitiesSection.css` exists:

Run: `cd frontend && find src/components/landing -name "UniversitiesSection.css"`

If it exists, delete it:

```bash
rm frontend/src/components/landing/UniversitiesSection.css
```

**Step 3: Test universities section**

Run: `cd frontend && npm run dev`

Actions:
1. Navigate to `/` (landing page)
2. Scroll to universities section
3. Verify horizontal layout: logo on left, name on right
4. Verify all 5 university logos load correctly
5. Verify clean, minimal design with no tacky effects
6. Verify hover state looks good
7. Test on mobile (resize browser)

Expected: Clean horizontal layout, logos visible, minimal design

**Step 4: Commit universities section update**

```bash
git add frontend/src/components/landing/UniversitiesSection.tsx
# If CSS file was deleted:
git add frontend/src/components/landing/UniversitiesSection.css
git commit -m "feat: update universities section with logo+name layout #87"
```

---

## Task 5: Update Landing Page CTA for Logged-In Users (#90)

**Files:**
- Modify: `frontend/src/components/landing/HeroSection.tsx:1-186`
- Modify: `frontend/src/pages/Index.tsx:1-95`

**Step 1: Update HeroSection to accept isLoggedIn prop**

Modify `frontend/src/components/landing/HeroSection.tsx`:

Add prop interface at the top:

```typescript
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/lib/auth";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

interface HeroSectionProps {
  isLoggedIn?: boolean;
}

const HeroSection = ({ isLoggedIn = false }: HeroSectionProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const handleContinueWithGoogle = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
      navigate("/auth/callback");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : null;
      console.error("Google sign-in error:", error);
      toast({
        variant: "destructive",
        title: "Sign-in failed",
        description: errorMessage || "Could not sign in with Google. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoToDashboard = () => {
    navigate("/dashboard");
  };
```

**Step 2: Update button to conditionally show "Go to Dashboard"**

Replace the button section (around lines 51-83):

```typescript
<div className="flex flex-col gap-4 animate-fade-in" style={{ animationDelay: "0.2s" }}>
  <Button
    variant="cta"
    size="lg"
    className="rounded-full gap-3 h-14 text-base font-semibold px-8 w-fit"
    onClick={isLoggedIn ? handleGoToDashboard : handleContinueWithGoogle}
    disabled={!isLoggedIn && loading}
  >
    {isLoggedIn ? (
      <>
        Go to Dashboard
      </>
    ) : (
      <>
        <svg className="w-5 h-5" viewBox="0 0 24 24">
          <path
            fill="currentColor"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="currentColor"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="currentColor"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="currentColor"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
        {loading ? "Signing in..." : "Continue with Google"}
      </>
    )}
  </Button>

  <p className="text-sm font-medium text-muted-foreground/80 tracking-wide uppercase">
    For verified university students only
  </p>
</div>
```

**Step 3: Update Index page to pass isLoggedIn prop**

Modify `frontend/src/pages/Index.tsx`:

Update the HeroSection component call (around line 82):

```typescript
return (
  <div className="min-h-screen bg-background">
    <AppNavbar isLoggedIn={!!user} />
    <HeroSection isLoggedIn={!!user} />
    <FeaturesSection />
    <UniversitiesSection />
    <HowItWorksSection />
    <PublicLeaderboardSection />
    <PrivateRoomsSection />
    <Footer />
  </div>
);
```

**Step 4: Remove auto-redirect for logged-in users on Index page**

Remove or comment out the auto-redirect logic in Index.tsx (lines 52-58):

```typescript
// REMOVE THIS:
// useEffect(() => {
//   // If user is logged in and has completed onboarding, redirect to dashboard
//   if (!loading && user && userProfile?.onboardingComplete) {
//     navigate("/dashboard");
//   }
// }, [user, userProfile, loading, navigate]);
```

**Step 5: Test landing page CTA**

Run: `cd frontend && npm run dev`

Actions:
1. Navigate to `/` while logged OUT
2. Verify button shows "Continue with Google" with Google icon
3. Sign in with Google, complete onboarding
4. Navigate to `/` (click logo or manually)
5. Verify landing page loads (no auto-redirect)
6. Verify button now shows "Go to Dashboard" (no Google icon)
7. Click "Go to Dashboard" button
8. Verify navigation to `/dashboard`

Expected: Button changes based on login state, landing page accessible when logged in

**Step 6: Commit landing page CTA update**

```bash
git add frontend/src/components/landing/HeroSection.tsx frontend/src/pages/Index.tsx
git commit -m "feat: update landing CTA for logged-in users #90"
```

---

## Task 6: Final Testing and Verification

**Step 1: Test all fixes together**

Run: `cd frontend && npm run dev`

Test matrix:
- [ ] Heatmap: No future dates, no extra cells (#85)
- [ ] Heatmap: Year selector works, "Viewing YYYY" label shows (#89)
- [ ] Heatmap: Year change updates heatmap only, stats stay current (#89)
- [ ] Rooms: Exactly 3 cards visible, no cut-off (#86)
- [ ] Rooms: Navigation arrows work smoothly (#86)
- [ ] Universities: Horizontal logo + name layout (#87)
- [ ] Universities: All logos load correctly (#87)
- [ ] Landing: "Go to Dashboard" button when logged in (#90)
- [ ] Landing: "Continue with Google" button when logged out (#90)
- [ ] Landing: No auto-redirect when logged in (#90)

**Step 2: Test responsive design**

Actions:
1. Resize browser to mobile width (375px)
2. Test all components on mobile
3. Verify layouts don't break
4. Verify buttons are tappable
5. Test on tablet width (768px)

**Step 3: Check console for errors**

Actions:
1. Open browser DevTools console
2. Navigate through all affected pages
3. Verify no errors or warnings
4. Check network tab for failed requests

Expected: No console errors, all features work

**Step 4: Create final summary commit (if needed)**

If any small tweaks were made during testing:

```bash
git add .
git commit -m "chore: polish and final testing adjustments"
```

---

## Success Criteria

- [ ] Heatmap filters out all future dates beyond today (#85)
- [ ] Heatmap grid has no extra empty cells at the end (#85)
- [ ] Year selector dropdown appears in top-right of heatmap (#89)
- [ ] Selecting a year updates only the heatmap, not dashboard stats (#89)
- [ ] "Viewing YYYY" label appears when viewing non-current year (#89)
- [ ] Rooms carousel shows exactly 3 cards fully visible (#86)
- [ ] No cards are cut off on left or right edges (#86)
- [ ] Universities section uses horizontal layout with logo + name (#87)
- [ ] All 5 university logos load and display correctly (#87)
- [ ] Design is clean and minimal, not tacky (#87)
- [ ] Landing page CTA shows "Go to Dashboard" when logged in (#90)
- [ ] Landing page CTA shows "Continue with Google" when logged out (#90)
- [ ] Logged-in users can access landing page without auto-redirect (#90)
- [ ] All features work on mobile and tablet screens
- [ ] No console errors or warnings

---

## Deployment

After all tasks complete and tests pass:

**Step 1: Push to GitHub**

```bash
git push origin misbah
```

Expected: All commits pushed to remote branch `misbah`

**Step 2: Verify Vercel deployment**

Vercel auto-deploys on push to main branches.

Actions:
1. Wait for Vercel deployment to complete (check Vercel dashboard)
2. Navigate to production URL
3. Test all 5 fixes on production
4. Verify no regressions

**Step 3: Close GitHub issues**

If issues #85, #86, #87, #89, #90 exist on GitHub, close them referencing the commits.

---

## Notes

- All changes are frontend-only, no API or backend changes required
- Heatmap fix relies on filtering dates, not API changes
- Year selector fetches data via existing `getDashboardData` Cloud Function
- Rooms carousel is purely presentational (mock data)
- Universities section uses existing logo assets
- Landing page CTA is a simple conditional render based on auth state
- No breaking changes expected
- All commits follow 8-10 word format with issue number
