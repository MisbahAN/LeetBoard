# LeetBoard

**Stay consistent. Track your grind. Compete with your campus.**

Made by Misbah Ahmed Nauman  
[MisbahAN.com](https://misbahan.com) | [LinkedIn](https://www.linkedin.com/in/misbahan/)

---

## Project Overview

**Product Name:** LeetBoard

**Tagline:** "Your university's LeetCode grind, visualized and ranked."

**What it is:** A web app where students log in with their university email, link their verified LeetCode username, and see hourly-refreshed leaderboards, streak tracking, and private rooms for competing with friends. Starting with University of Alberta (@ualberta.ca), expanding to other universities later.

---

## The 5-Step Development Flow

### Step 0: Brainstorm & Architecture ✅
- High-level product vision
- Feature decisions
- Tech stack choices
- UI/UX direction

### Step 1: LeetCode API Testing
- Test alfa-leetcode-api endpoints
- Validate response structure
- Confirm data reliability
- Check avatar availability
- Verify calendar/heatmap data format
- Test rate limits

### Step 2: Firestore Schema & Backend Logic
- Design exact Firestore collections
- Define document structures
- Plan Firebase Functions endpoints
- Set up hourly CRON jobs
- Implement LeetCode verification workflow
- Configure Firestore security rules

### Step 3: UI/UX with Lovable
- Create comprehensive Lovable prompt
- Specify LeetCode-style design (colors, fonts, spacing)
- Define all pages and components
- Generate initial frontend codebase
- Export to local VSCode

### Step 4: Integration & Logic
- Wire frontend to Firebase backend
- Implement Firebase Auth (email link)
- Connect Firestore queries
- Build heatmap visualization
- Implement leaderboard sorting/filtering
- Complete private rooms functionality

### Step 5: Deployment & Production
- Deploy frontend to Vercel
- Deploy Firebase Functions
- Configure domain (leetboard.dev or similar)
- Set up CRON jobs
- Performance optimization
- Final testing

---

## Complete Product Flow

### 1. Landing Page
**URL:** `/`

**Content:**
- Hero section
  - Left: Logo, tagline, subtext
  - Right: Screenshot/mockup of leaderboard or heatmap
- CTAs: "Get Started" and "Log In"
- Features section (3 cards):
  - Hourly Refreshed Leaderboard
  - Streak Heatmaps (like GitHub contribution graph)
  - Private Rooms for Friends
- Footer with placeholder links + "Future Features" section

### 2. Authentication Flow
**Method:** Firebase Email Link (magic link)

**Process:**
1. User clicks "Get Started" or "Log In"
2. Enter email form
   - Validation: Must end with `@ualberta.ca`
   - Error message if wrong domain
3. Backend sends Firebase magic link
4. User clicks link from email
5. Token validated → session created
6. Redirect to Onboarding (first time) or Dashboard (returning)

### 3. Onboarding (First-Time Users)
**URL:** `/onboarding`

**Required Fields:**
- Full Name
- Program (dropdown or text input)
- Graduation Year (dropdown: 2025-2030)
- LeetCode Username

**LeetCode Verification Process:**
1. User enters LC username
2. System generates verification code: `LEETBOARD-XYZ123`
3. Instructions displayed:
   - "Go to your LeetCode profile settings"
   - "Add this code to your 'About Me' section"
   - "Click 'Verify' below"
4. User clicks "Verify"
5. Backend calls `/:username/profile` from alfa-leetcode-api
6. If code found in profile → `leetcodeVerified = true`
7. User can remove code afterwards

**Note:** This ownership verification prevents users from linking random LeetCode profiles.

### 4. Dashboard
**URL:** `/dashboard`

**Components:**

**User Profile Card:**
- Avatar (fetched from LeetCode API if available, else initials)
- Name
- LeetCode username
- University
- Verified badge
- Current rank at UAlberta (e.g., "#12")
- Last synced timestamp
- "Refresh Now" button (10-minute cooldown)

**Stats Cards (Grid Layout):**
- Total Solved (with Easy/Medium/Hard breakdown)
- Current Streak & Longest Streak
- Last 7 Days Solved
- Last 30 Days Solved
- Contest Rating (if available, else "N/A")

**Submission Heatmap:**
- Exact GitHub contribution-style grid
- Shows last ~365 days
- Color intensity based on problems solved per day
- Matches LeetCode green color palette

**Recent Activity:**
- List of last 10-20 accepted submissions
- Columns: Problem Name, Difficulty, Time Solved
- Difficulty color-coded like LeetCode

**Sync Info:**
- "Stats auto-refresh every hour. Manual refresh available every 10 minutes."
- Display last sync time

### 5. Leaderboard
**URL:** `/leaderboard`

**Filters:**
- University: University of Alberta (disabled in MVP, placeholder for future)
- Sort By:
  - Total Solved (default)
  - Last 30 Days Solved
  - Current Streak
  - Longest Streak
  - Contest Rating
- Filter By Graduation Year (dropdown)

**Table Columns:**
- Rank
- Avatar
- Name
- LeetCode Username
- Grad Year + Program
- Total Solved (with E/M/H indicators)
- 30-Day Solved
- Current Streak
- Visual progress bar (optional)

**Responsive:**
- Desktop: Full table
- Mobile: Stacked cards, one per user

**Footer Note:**
- "Stats update automatically every hour. Last global sync: [timestamp]"

### 6. Private Rooms (MVP Feature)

**Rooms List Page** (`/rooms`)
- "Create Room" button
- "Join Room" input (enter invite code)
- List of user's rooms:
  - Room name
  - Member count
  - User's rank in room
  - Last activity

**Create Room Modal:**
- Room Name (required)
- Description (optional)
- Generates unique invite code: `LB-UOFA-1234`
- Shows invite code immediately after creation

**Room Detail Page** (`/rooms/:roomId`)

**Header:**
- Room name
- Invite code (copy button)
- Member count
- Settings icon (owner only)

**Room Owner Permissions:**
- Remove members
- Regenerate invite code
- Edit room name/description
- Delete room

**Heatmap Comparison Section:**
- Grid showing all members' submission heatmaps
- One strip per user for visual comparison
- Same color scheme as individual dashboards

**Room Leaderboard:**
- Same sorting options as global leaderboard
- Filtered to room members only
- Shows relative rankings within room

**Future Features (Displayed but Disabled):**
- Notifications for room activity
- Room chat
- Side-by-side problem comparison
- Custom challenges

---

## Technical Implementation

### Tech Stack
- **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Backend:** Firebase Functions (Node.js)
- **Database:** Firestore
- **Auth:** Firebase Email Link Authentication
- **Hosting:** Vercel (frontend), Firebase (backend functions)
- **Domain:** Custom domain (e.g., leetboard.dev)

### Data Sync Strategy (Hybrid Approach)

**1. Hourly Auto-Refresh:**
- Firebase Cloud Function runs every hour
- Loops through users active in last 7 days
- Calls alfa-leetcode-api for each user
- Updates Firestore `userStats` collection
- This ensures predictable, consistent updates

**2. Manual Refresh:**
- User can click "Refresh Now" button
- Rate limited: 10-minute cooldown per user
- Updates `lastSyncedAt` timestamp
- Prevents API abuse while allowing on-demand updates

**Frontend Display:**
- "Stats auto-refresh hourly. Manual refresh every 10 minutes."
- Show last sync time: "Last updated: 2 hours ago"

### Firestore Collections (High-Level)

**users:**
```
{
  id: string (Firebase UID)
  email: string
  domain: string (e.g., "ualberta.ca")
  name: string
  program: string
  gradYear: number
  leetcodeUsername: string
  leetcodeVerified: boolean
  createdAt: timestamp
  updatedAt: timestamp
  lastSyncedAt: timestamp
}
```

**userStats:**
```
{
  userId: string
  lcUsername: string
  totalSolved: number
  easySolved: number
  mediumSolved: number
  hardSolved: number
  currentStreak: number
  longestStreak: number
  lastActiveDate: timestamp
  last7DaysSolved: number
  last30DaysSolved: number
  contestRating: number | null
  contestCount: number | null
  calendarRaw: object (for heatmap)
  recentProblems: array
  updatedAt: timestamp
}
```

**rooms:**
```
{
  id: string
  name: string
  description: string
  ownerId: string
  inviteCode: string
  createdAt: timestamp
  updatedAt: timestamp
}
```

**roomMembers:**
```
{
  id: string
  roomId: string
  userId: string
  role: "owner" | "member"
  joinedAt: timestamp
}
```

### alfa-leetcode-api Endpoints Used

**User Data:**
- `GET /:username` - Basic profile info
- `GET /:username/solved` - Detailed solve counts
- `GET /:username/calendar?year=2025` - Submission calendar (for streaks & heatmap)
- `GET /:username/acSubmission?limit=50` - Recent accepted submissions
- `GET /:username/contest` - Contest stats
- `GET /:username/profile` - Full profile (for verification check)

**Problem Data (Future):**
- `GET /problems?difficulty=MEDIUM&limit=20` - Problem recommendations
- `GET /problems?tags=dp+graph` - Filtered problems

**Rate Limiting:**
- API has built-in rate limiting
- Cache responses in Firestore
- Never call API on every page load
- Use `lastSyncedAt` to prevent unnecessary calls

### Avatar Handling
1. Try to fetch from LeetCode API profile endpoint
2. If avatar URL available, use it
3. If not available, generate initials from user name
4. Style initials exactly like LeetCode's fallback avatars

---

## Design System (LeetCode Clone)

### Colors
- Background: Dark charcoal/grey
- Cards: Near-black or dark grey
- Primary Accent: **#FFA116** (LeetCode yellow)
- Success/Solved: **#00B8A3** (LeetCode green)
- Easy: **#00B8A3**
- Medium: **#FFA116**
- Hard: **#EF4743**

### Typography
- Font Family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif
- Copy exact font weights and sizes from LeetCode

### Component Style
- Match LeetCode's card shadows
- Match border radius
- Match spacing/padding
- Copy exact hover states and transitions
- Replicate button styles

### Responsive Design
- Mobile-first approach
- Sticky top navbar on mobile
- Tables convert to stacked cards on small screens
- Touch-friendly button sizes
- Bottom spacing for mobile scroll

---

## Deployment Strategy

### Domain Setup
- Purchase domain (e.g., leetboard.dev)
- Can buy through Vercel, Namecheap, or any registrar
- DNS is independent of hosting provider

**DNS Configuration:**
- Root domain (`leetboard.dev`) → Vercel (frontend)
- API subdomain (`api.leetboard.dev`) → Firebase Functions
- Use A records or CNAME as needed

### Frontend Deployment (Vercel)
1. Connect GitHub repo to Vercel
2. Configure build settings for Next.js
3. Set environment variables (Firebase config)
4. Deploy
5. Point custom domain to Vercel

### Backend Deployment (Firebase)
1. Deploy Firebase Functions: `firebase deploy --only functions`
2. Set up scheduled functions for hourly sync
3. Configure Firebase Authentication
4. Set Firestore security rules
5. Configure CORS for Vercel domain

---

## Security Considerations

### Firestore Rules
- Users can only read/write their own data
- Leaderboard data is publicly readable
- Room data readable by room members only
- Only room owners can modify room settings

### Rate Limiting
- Manual refresh: 10-minute cooldown per user
- Prevent API abuse
- Cache all API responses in Firestore

### Email Verification
- Only @ualberta.ca emails allowed
- Firebase Email Link prevents fake accounts
- No password storage needed

### LeetCode Profile Verification
- Prevents linking other users' profiles
- Ownership proven via "About Me" code
- Optional removal after verification

---

## Future Implementations (Post-MVP)

### Multi-University Support
- Add more domains: @ucalgary.ca, @uwaterloo.ca, @ubc.ca
- Cross-university leaderboard
- University comparisons
- Per-university filtering

### Advanced Features
- Browser extension for real-time sync (detects submissions on LeetCode)
- Problem recommendations based on solved history
- Cohort/class grouping by graduation year
- Contest tracking and predictions
- Weekly/monthly progress reports
- Email notifications for room activity
- Room chat functionality
- Custom challenges within rooms
- Achievement badges ("🔥 7-day streak", "Night Owl", etc.)
- Public shareable profile pages

### Analytics
- Personal progress trends
- Difficulty distribution analysis
- Topic/tag strength analysis
- Time-of-day solving patterns
- Comparison against university averages

---

## Project Structure & Context Management

### Repository Organization
```
/leetboard
├── /docs
│   └── architecture.md (pin all key decisions here)
├── /src
│   ├── /app (Next.js pages)
│   ├── /components
│   ├── /lib (Firebase, utils)
│   └── /styles
├── /firebase
│   ├── /functions
│   └── firebase.json
└── README.md
```

### Chat Structure
Create separate chats for each step to prevent hallucination:
- Reference architecture.md at start of each chat
- Copy key decisions from previous steps
- Update architecture.md after finalizing each step
- Maintain project context through documentation

---

## Important Notes & Reminders

### API Reliability
- **Must test alfa-leetcode-api thoroughly before building**
- Verify all endpoint responses match expectations
- Check rate limits and caching requirements
- Confirm avatar availability
- Validate calendar data structure for heatmap
- Test with multiple real LeetCode usernames

### Data Freshness
- **Hourly refresh** is the primary sync method
- Manual refresh available with 10-min cooldown
- Always display last sync timestamp
- Users understand there's up to 1-hour latency

### LeetCode Verification
- **Critical for preventing abuse**
- Must verify "About Me" check works with API
- Provide clear instructions to users
- Make verification required before stats appear

### Mobile Responsiveness
- **Mobile-first is mandatory**
- Test on actual devices
- Ensure heatmap is readable on small screens
- Touch-friendly interface elements

### Scalability
- Start with UAlberta only
- Architecture supports easy addition of new universities
- Domain-based filtering built into schema
- Keep code modular for future expansion

---

## Subject to Change

**This document is a living brainstorm.** As you test the alfa-leetcode-api and implement features, you may need to:
- Adjust API endpoint usage based on actual response structure
- Modify sync frequency if rate limits are too restrictive
- Simplify or enhance features based on user testing
- Change database schema based on performance needs
- Update UI/UX based on feedback

**Always update this document when making architectural decisions.**

---

*Last Updated: Initial Brainstorm*
*Next Step: API Testing & Validation*
