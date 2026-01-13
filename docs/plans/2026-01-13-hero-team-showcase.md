# Hero Team Showcase Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace Hero section's live leaderboard with a "Built by Students" showcase featuring team social links.

**Architecture:** Remove Firestore data fetching and replace with hardcoded team member data. Transform table structure to display social media icons (LinkedIn, GitHub, Portfolio) instead of metrics (Solved, Streak).

**Tech Stack:** React 18, TypeScript, react-icons (FaGithub, FaLinkedin from fa6), Lucide icons (ExternalLink)

---

## Task 1: Install react-icons Package

**Files:**
- Modify: `frontend/package.json`

**Step 1: Install react-icons**

Run: `cd frontend && npm install react-icons`
Expected: Package installed successfully, package.json and package-lock.json updated

**Step 2: Verify installation**

Run: `npm list react-icons`
Expected: Shows installed version of react-icons

**Step 3: Commit dependency**

```bash
git add package.json package-lock.json
git commit -m "build: add react-icons for social media icons #111"
```

---

## Task 2: Update HeroSection Imports and Interfaces

**Files:**
- Modify: `frontend/src/components/landing/HeroSection.tsx:1-24`

**Step 1: Read current HeroSection file**

Verify current imports and understand structure.

**Step 2: Update imports**

Replace the imports section:

```typescript
// REMOVE these imports:
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Flame, Trophy } from "lucide-react";

// KEEP these imports:
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { ExternalLink } from "lucide-react";

// ADD these new imports:
import { FaGithub, FaLinkedin } from "react-icons/fa6";
```

**Step 3: Replace LeaderboardUser interface with TeamMember**

Remove:
```typescript
interface LeaderboardUser {
  rank: number;
  uid: string;
  displayName: string;
  avatar: string | null;
  university: string;
  totalSolved: number;
  currentStreak: number;
  leetcodeUsername: string | null;
}
```

Add:
```typescript
interface TeamMember {
  rank: number;
  name: string;
  role: string;
  githubUsername: string;
  linkedinUrl: string;
  portfolioUrl: string | null;
  avatar: string;
}
```

**Step 4: Add hardcoded team data**

After the interface, add:
```typescript
const teamMembers: TeamMember[] = [
  {
    rank: 1,
    name: "Misbah Ahmed",
    role: "SWE Intern",
    githubUsername: "misbahAN",
    linkedinUrl: "https://www.linkedin.com/in/misbahan",
    portfolioUrl: "https://www.misbahan.com/",
    avatar: "https://github.com/misbahAN.png"
  },
  {
    rank: 2,
    name: "Muhammad Zain",
    role: "ML Researcher",
    githubUsername: "MuhammadZain2005",
    linkedinUrl: "https://www.linkedin.com/in/mzainasad/",
    portfolioUrl: "https://www.muhzain.me/",
    avatar: "https://github.com/MuhammadZain2005.png"
  },
  {
    rank: 3,
    name: "Raahim Khan",
    role: "AI Researcher",
    githubUsername: "Raahim24",
    linkedinUrl: "https://www.linkedin.com/in/raahimk24/",
    portfolioUrl: null,
    avatar: "https://github.com/Raahim24.png"
  }
];
```

**Step 5: Test imports compile**

Run: `cd frontend && npm run build`
Expected: No TypeScript errors about imports

---

## Task 3: Remove Firestore State and Logic

**Files:**
- Modify: `frontend/src/components/landing/HeroSection.tsx:25-104`

**Step 1: Remove state variables**

In the HeroSection component, remove:
```typescript
const [topUsers, setTopUsers] = useState<LeaderboardUser[]>([]);
const [lastUpdated, setLastUpdated] = useState<string>("");
```

**Step 2: Remove useEffect and fetchTopUsers logic**

Remove the entire useEffect block (lines ~32-75 in current file):
```typescript
useEffect(() => {
  const fetchTopUsers = async () => {
    try {
      const cacheDoc = await getDoc(
        doc(db, "leaderboardCache", "public-currentStreak")
      );
      // ... entire fetch logic
    } catch (err) {
      console.error("Error fetching top users:", err);
    }
  };

  fetchTopUsers();
}, []);
```

**Step 3: Remove handleRowClick function**

Remove:
```typescript
const handleRowClick = (leetcodeUsername: string | null) => {
  if (leetcodeUsername) {
    window.open(`https://leetcode.com/${leetcodeUsername}`, "_blank");
  }
};
```

**Step 4: Keep other handler functions**

Keep `handleContinueWithGoogle` and `handleGoToDashboard` as they are still needed.

**Step 5: Verify component structure**

Run: `npm run build`
Expected: Component compiles, though JSX will need updating in next task

---

## Task 4: Update Card Header

**Files:**
- Modify: `frontend/src/components/landing/HeroSection.tsx:170-183`

**Step 1: Locate header section**

Find the header section inside the leaderboard card:
```typescript
<div className="flex items-center justify-between px-6 py-4 border-b border-border bg-background/40">
```

**Step 2: Replace header content**

Replace:
```typescript
<h3 className="text-base font-semibold text-foreground tracking-tight">Live Rankings</h3>
<span className="flex items-center gap-2 text-xs font-medium text-primary">
  <span className="relative flex h-2 w-2">
    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
  </span>
  <span className="tracking-tight">{lastUpdated || 'Updated recently'}</span>
</span>
```

With:
```typescript
<h3 className="text-base font-semibold text-foreground tracking-tight">Built by Students</h3>
```

**Step 3: Test visual appearance**

Run: `npm run dev`
Navigate to: `http://localhost:5173/`
Expected: Header shows "Built by Students" without live indicator

---

## Task 5: Update Table Header Row

**Files:**
- Modify: `frontend/src/components/landing/HeroSection.tsx:185-191`

**Step 1: Locate table header**

Find the table header grid:
```typescript
<div className="grid grid-cols-12 gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground">
```

**Step 2: Replace column headers**

Replace:
```typescript
<div className="col-span-1">#</div>
<div className="col-span-5">User</div>
<div className="col-span-3">Solved</div>
<div className="col-span-3 text-right">Streak</div>
```

With:
```typescript
<div className="col-span-1">#</div>
<div className="col-span-5">Name</div>
<div className="col-span-2 text-center">LinkedIn</div>
<div className="col-span-2 text-center">GitHub</div>
<div className="col-span-2 text-center">Portfolio</div>
```

**Step 3: Verify header layout**

Run: `npm run dev`
Expected: Table headers show "Name", "LinkedIn", "GitHub", "Portfolio"

---

## Task 6: Replace Table Body with Team Members

**Files:**
- Modify: `frontend/src/components/landing/HeroSection.tsx:193-285`

**Step 1: Locate table body section**

Find the table body div:
```typescript
<div className="p-4 space-y-2">
```

**Step 2: Replace loading check and map logic**

Replace:
```typescript
{topUsers.length === 0 ? (
  <div className="py-12 text-center text-muted-foreground">
    Loading leaderboard...
  </div>
) : (
  topUsers.map((user) => {
    const isClickable = user.leetcodeUsername !== null;
    return (
      // ... existing row structure
    );
  })
)}
```

With:
```typescript
{teamMembers.map((member) => (
  <div
    key={member.rank}
    className="group grid grid-cols-12 gap-4 px-4 py-3.5 rounded-xl bg-background/70 border border-border/40 transition-all duration-200"
  >
    {/* Rank Badge - Col 1 */}
    <div className="col-span-1 flex items-center justify-center">
      <div
        className={`flex items-center justify-center w-7 h-7 rounded-lg font-bold text-sm ${
          member.rank === 1
            ? "bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/30"
            : member.rank === 2
            ? "bg-slate-400/20 text-slate-300 ring-1 ring-slate-400/30"
            : "bg-orange-600/20 text-orange-400 ring-1 ring-orange-600/30"
        }`}
      >
        {member.rank}
      </div>
    </div>

    {/* Name & Avatar - Col 2 */}
    <div className="col-span-5 flex items-center gap-3 min-w-0">
      <img
        src={member.avatar}
        alt={member.name}
        className="w-8 h-8 rounded-full flex-shrink-0"
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-[15px] text-foreground tracking-tight truncate">
          {member.name}
        </p>
        <p className="text-xs text-muted-foreground truncate">
          {member.role}
        </p>
      </div>
    </div>

    {/* LinkedIn - Col 3 */}
    <div className="col-span-2 flex items-center justify-center">
      <a
        href={member.linkedinUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="p-2 rounded-lg hover:bg-primary/10 transition-colors"
        aria-label={`${member.name} LinkedIn`}
      >
        <FaLinkedin className="w-5 h-5 text-[#0A66C2]" />
      </a>
    </div>

    {/* GitHub - Col 4 */}
    <div className="col-span-2 flex items-center justify-center">
      <a
        href={`https://github.com/${member.githubUsername}`}
        target="_blank"
        rel="noopener noreferrer"
        className="p-2 rounded-lg hover:bg-primary/10 transition-colors"
        aria-label={`${member.name} GitHub`}
      >
        <FaGithub className="w-5 h-5 text-foreground" />
      </a>
    </div>

    {/* Portfolio - Col 5 */}
    <div className="col-span-2 flex items-center justify-center">
      {member.portfolioUrl ? (
        <a
          href={member.portfolioUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="p-2 rounded-lg hover:bg-primary/10 transition-colors"
          aria-label={`${member.name} Portfolio`}
        >
          <ExternalLink className="w-5 h-5 text-primary" />
        </a>
      ) : (
        <span className="text-muted-foreground text-sm">—</span>
      )}
    </div>
  </div>
))}
```

**Step 3: Test team member rendering**

Run: `npm run dev`
Navigate to: `http://localhost:5173/`
Expected:
- 3 team members displayed (Misbah, Zain, Raahim)
- Rank badges show gold, silver, bronze colors
- Avatars load from GitHub
- All names and roles display correctly

---

## Task 7: Test Social Links and Interactions

**Files:**
- Test: Browser manual testing

**Step 1: Test LinkedIn links**

In browser:
1. Click Misbah's LinkedIn icon
2. Click Zain's LinkedIn icon
3. Click Raahim's LinkedIn icon

Expected: All open correct LinkedIn profiles in new tabs

**Step 2: Test GitHub links**

In browser:
1. Click Misbah's GitHub icon
2. Click Zain's GitHub icon
3. Click Raahim's GitHub icon

Expected: All open correct GitHub profiles in new tabs

**Step 3: Test Portfolio links**

In browser:
1. Click Misbah's Portfolio icon → opens https://www.misbahan.com/
2. Click Zain's Portfolio icon → opens https://www.muhzain.me/
3. Verify Raahim shows "—" instead of icon

Expected: Portfolio links work, Raahim shows em dash

**Step 4: Test hover states**

In browser:
1. Hover over each social icon
2. Verify background changes to `bg-primary/10`

Expected: Hover states work smoothly

**Step 5: Verify icon colors**

In browser:
1. LinkedIn icons should be blue (#0A66C2)
2. GitHub icons should match theme foreground
3. Portfolio icons should be primary color

Expected: All colors match design specification

---

## Task 8: Run Linter and Build

**Files:**
- All modified files

**Step 1: Run ESLint**

Run: `cd frontend && npm run lint`
Expected: No linting errors

**Step 2: Fix any linting issues**

If errors appear:
- Remove unused imports (useState if removed)
- Fix any formatting issues
- Address accessibility warnings

**Step 3: Run TypeScript build**

Run: `npm run build`
Expected: Build succeeds with no TypeScript errors

**Step 4: Check for console errors**

Run: `npm run dev`
Open browser console
Expected: No errors about missing data or failed requests

---

## Task 9: Visual QA and Responsive Testing

**Files:**
- Test: Browser testing across viewports

**Step 1: Test desktop layout (1920px)**

In browser:
1. Open DevTools, set viewport to 1920x1080
2. Verify table displays properly
3. Check spacing and alignment

Expected: All elements aligned correctly

**Step 2: Test tablet landscape (1024px)**

Set viewport to 1024x768
Expected: Table still displays (lg:block breakpoint)

**Step 3: Test mobile (375px)**

Set viewport to 375x667
Expected: Leaderboard card hidden (only shows on lg breakpoint)

**Step 4: Test avatar loading**

1. Open Network tab
2. Verify 3 avatar images load from github.com
3. Check for failed image requests

Expected: All GitHub avatars load successfully

**Step 5: Test accessibility**

Run: Lighthouse audit in DevTools
Focus on:
- Color contrast ratios
- Keyboard navigation
- Screen reader labels

Expected: No major accessibility issues

---

## Task 10: Commit Changes

**Files:**
- Modify: `frontend/src/components/landing/HeroSection.tsx`

**Step 1: Review changes**

Run: `git diff frontend/src/components/landing/HeroSection.tsx`
Verify:
- Removed Firestore imports and logic
- Added react-icons imports
- Replaced LeaderboardUser with TeamMember
- Updated table structure
- Added team member data

**Step 2: Stage changes**

```bash
git add frontend/src/components/landing/HeroSection.tsx
```

**Step 3: Commit with proper format**

```bash
git commit -m "feat: replace hero leaderboard with team showcase #111"
```

Expected: Commit created successfully

**Step 4: Verify commit**

Run: `git log --oneline -1`
Expected: Shows commit with message following 8-10 word format with #111

---

## Task 11: Final Verification

**Files:**
- All modified files

**Step 1: Clean rebuild**

```bash
cd frontend
rm -rf node_modules/.vite
npm run build
```

Expected: Clean build succeeds

**Step 2: Run dev server**

Run: `npm run dev`
Expected: Server starts on port 5173 or 5174

**Step 3: Test full user flow**

As logged-out user:
1. Visit landing page
2. Scroll to hero section
3. Verify "Built by Students" header
4. Click all 7 social links (LinkedIn, GitHub, Portfolio for each member)
5. Verify all links work

Expected: All interactions work smoothly

**Step 4: Check for unused code**

Search codebase for:
- Unused `Flame` icon import
- Unused `Trophy` icon import
- References to removed `topUsers` state
- References to `lastUpdated` state

Expected: No unused code remains

**Step 5: Verify no Firestore calls**

Open Network tab, refresh page
Filter for "firestore" requests
Expected: No requests to leaderboardCache

---

## Completion Checklist

- [ ] react-icons package installed
- [ ] Imports updated (added FaGithub, FaLinkedin; removed Firestore)
- [ ] TeamMember interface created with team data
- [ ] Removed state variables (topUsers, lastUpdated)
- [ ] Removed useEffect and fetchTopUsers logic
- [ ] Removed handleRowClick function
- [ ] Updated header to "Built by Students"
- [ ] Updated table headers (Name, LinkedIn, GitHub, Portfolio)
- [ ] Replaced table body with team member rows
- [ ] All social links work correctly
- [ ] LinkedIn icons show in blue (#0A66C2)
- [ ] GitHub icons match theme
- [ ] Portfolio icons use primary color
- [ ] Raahim shows "—" for portfolio
- [ ] Hover states work on all icons
- [ ] No linting errors
- [ ] Build succeeds
- [ ] No console errors
- [ ] Responsive layout maintained
- [ ] Accessibility verified
- [ ] Commit follows format (8-10 words with #111)

---

## Reference

- **Issue**: #111
- **Design Doc**: `docs/plans/2026-01-13-hero-team-showcase-design.md`
- **Component**: `frontend/src/components/landing/HeroSection.tsx`
- **Icon Library**: react-icons (fa6)
- **Team Members**: Misbah (SWE Intern), Zain (ML Researcher), Raahim (AI Researcher)
- **Social Platforms**: LinkedIn, GitHub, Portfolio
