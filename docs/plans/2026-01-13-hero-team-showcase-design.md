# Hero Team Showcase Design

**Goal:** Replace the Hero section's live leaderboard with a "Built by Students" showcase featuring the three team members and their social links.

**Architecture:** Transform existing leaderboard table structure to display hardcoded team member data with social media links instead of fetching live student rankings from Firestore.

**Tech Stack:** React 18, TypeScript, react-icons (FaGithub, FaLinkedin), Lucide icons (ExternalLink)

---

## Component Structure & Data Model

**Component:** `HeroSection.tsx`

**Changes:**
- Remove Firestore fetching logic (useEffect, getDoc, db imports)
- Remove dynamic state (`topUsers`, `lastUpdated`, `loading`)
- Replace with hardcoded team member data
- Update table structure from 4 columns (Rank, User, Solved, Streak) to 4 columns (Rank, Name, LinkedIn, GitHub, Portfolio)

**Data Structure:**
```typescript
interface TeamMember {
  rank: number;
  name: string;
  role: string;
  githubUsername: string;
  linkedinUrl: string;
  portfolioUrl: string | null;
  avatar: string; // GitHub avatar URL
}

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

**Avatar Fallback Strategy:**
- Primary: GitHub avatar (`https://github.com/{username}.png`)
- Fallback: If image fails to load, show initials in colored circle (existing pattern)

---

## Header & Table Structure

**Header Changes:**
```typescript
// FROM:
<h3 className="text-base font-semibold text-foreground tracking-tight">Live Rankings</h3>
<span className="flex items-center gap-2 text-xs font-medium text-primary">
  <span className="relative flex h-2 w-2">
    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
  </span>
  <span className="tracking-tight">{lastUpdated || 'Updated recently'}</span>
</span>

// TO:
<h3 className="text-base font-semibold text-foreground tracking-tight">Built by Students</h3>
```

**Table Header Row:**
```typescript
<div className="grid grid-cols-12 gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground">
  <div className="col-span-1">#</div>
  <div className="col-span-5">Name</div>
  <div className="col-span-2 text-center">LinkedIn</div>
  <div className="col-span-2 text-center">GitHub</div>
  <div className="col-span-2 text-center">Portfolio</div>
</div>
```

**Column Layout:**
- **Col 1 (col-span-1):** Rank number with badge styling (gold/silver/bronze)
- **Col 2 (col-span-5):** Avatar + Name + Role
- **Col 3 (col-span-2):** LinkedIn icon button (centered)
- **Col 4 (col-span-2):** GitHub icon button (centered)
- **Col 5 (col-span-2):** Portfolio icon button or "—" if null (centered)

**Dependencies:**
Install `react-icons`:
```bash
npm install react-icons
```

Import icons:
```typescript
import { FaGithub, FaLinkedin } from "react-icons/fa6";
import { ExternalLink } from "lucide-react"; // Already imported
```

---

## Row Rendering & Interaction

**Team Member Row Structure:**
```typescript
teamMembers.map((member) => (
  <div
    key={member.rank}
    className="group grid grid-cols-12 gap-4 px-4 py-3.5 rounded-xl bg-background/70 border border-border/40 transition-all duration-200"
  >
    {/* Rank Badge - Col 1 */}
    <div className="col-span-1 flex items-center justify-center">
      <div className={`flex items-center justify-center w-7 h-7 rounded-lg font-bold text-sm ${
        member.rank === 1
          ? "bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/30"
          : member.rank === 2
          ? "bg-slate-400/20 text-slate-300 ring-1 ring-slate-400/30"
          : "bg-orange-600/20 text-orange-400 ring-1 ring-orange-600/30"
      }`}>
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
))
```

**Interaction Design:**
- Remove row-level hover effects (no cursor pointer)
- Each social icon has individual hover state with `hover:bg-primary/10`
- Maintain existing rank badge colors (gold for 1st, silver for 2nd, bronze for 3rd)
- LinkedIn icon uses official LinkedIn blue (#0A66C2)
- GitHub icon uses theme foreground color
- Portfolio icon uses primary color
- Raahim's portfolio shows "—" (em dash) since he doesn't have one

---

## Code Cleanup

**Remove:**
- `useState` for `topUsers`, `lastUpdated`, `loading`
- `useEffect` for fetching data
- `fetchTopUsers` function
- Firestore imports: `doc`, `getDoc`, `db`
- `handleRowClick` function (no longer needed)
- `LeaderboardUser` interface
- Loading state conditional rendering
- Last updated timestamp logic

**Keep:**
- Card structure and styling
- Glow effect at bottom
- Responsive `lg:block` for desktop-only display
- All other Hero section content (left column with CTA)

---

## Visual Polish

**Icon Styling:**
- LinkedIn: `text-[#0A66C2]` (official LinkedIn blue)
- GitHub: `text-foreground` (matches theme)
- Portfolio: `text-primary` (brand color)
- Icon size: `w-5 h-5` for consistency
- Hover background: `hover:bg-primary/10` on icon container
- Padding: `p-2` on clickable area for better touch targets

**Accessibility:**
- All links have `aria-label` with meaningful text
- `target="_blank"` with `rel="noopener noreferrer"` for security
- Proper semantic HTML structure maintained
- Keyboard navigation supported through native link elements

---

## Testing Checklist

- [ ] GitHub avatars load correctly for all team members
- [ ] All social links open in new tabs
- [ ] LinkedIn icon displays in correct blue color
- [ ] Portfolio shows "—" for Raahim (no portfolio)
- [ ] Rank badges show correct colors (gold/silver/bronze)
- [ ] Hover states work on all icon buttons
- [ ] Responsive layout maintained (desktop-only display)
- [ ] No console errors about missing Firestore data
- [ ] All role titles display correctly under names
- [ ] Avatar fallback works if GitHub image fails to load

---

## Implementation Order

1. Install `react-icons` package
2. Create `TeamMember` interface and `teamMembers` array
3. Update imports (add react-icons, remove Firestore)
4. Remove state variables and useEffect
5. Update header text ("Built by Students")
6. Update table header row (new column labels)
7. Replace table body with team member mapping
8. Remove unused functions and interfaces
9. Test all links and visual styling
10. Commit with message format: "feat: replace hero leaderboard with team showcase #111"
