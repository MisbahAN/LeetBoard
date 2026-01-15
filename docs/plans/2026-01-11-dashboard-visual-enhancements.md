# Dashboard Visual Enhancement - Design Document

**Date:** January 11, 2026
**Status:** Approved
**Author:** Claude (with Raahim)

---

## Overview

Enhance the dashboard with sleek, Apple-inspired visual polish while maintaining the exact same layout structure. Add micro-interactions, smooth animations, and additional content sections to make the dashboard feel more premium and informative.

**Design Philosophy:** Clean, minimal, effortless. Subtle animations that delight without distracting.

---

## Goals

1. Add hover effects and micro-animations to existing cards (scale, glow, shadows)
2. Implement count-up animations for stats numbers on page load
3. Add sequential fade-in animations for badges
4. Create a quick stats bar with ranking, reputation, and active days
5. Expand recent submissions from 5 → 10 with difficulty badges
6. Add problem difficulty progress bars visualization
7. Enhance streak visualization with flame trail effect
8. Maintain exact same layout structure (no layout changes)

---

## Visual Enhancements

### 1. Card Hover Effects

**Target Elements:**
- Solved card
- Badges card
- Activity heatmap card
- Recent submissions card
- New quick stats bar
- New difficulty progress card

**Implementation:**

```tsx
// Add to card containers
className="transition-all duration-200 hover:scale-[1.02] hover:shadow-lg hover:shadow-primary/10 hover:border-primary/30"
```

**Behavior:**
- On hover: Scale up 2%, add soft shadow with primary color tint
- Border subtly glows with primary color
- Smooth 200ms transition for all properties
- Cards feel "lifted" and interactive

---

### 2. Number Count-Up Animations

**Target Elements:**
- Total solved number (75)
- Easy/Medium/Hard counts (50, 24, 1)
- Ranking, reputation, active days in quick stats bar
- Current streak, longest streak

**Implementation:**

Create a reusable `useCountUp` hook:

```tsx
// hooks/useCountUp.ts
import { useEffect, useState, useRef } from 'react';

interface UseCountUpOptions {
  end: number;
  duration?: number; // milliseconds
  delay?: number; // milliseconds
  enabled?: boolean;
}

export const useCountUp = ({
  end,
  duration = 1200,
  delay = 0,
  enabled = true
}: UseCountUpOptions) => {
  const [count, setCount] = useState(0);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (!enabled || hasAnimated.current) return;

    const timeout = setTimeout(() => {
      hasAnimated.current = true;
      const startTime = Date.now();
      const startValue = 0;

      const animate = () => {
        const now = Date.now();
        const progress = Math.min((now - startTime) / duration, 1);

        // Ease-out cubic function for smooth deceleration
        const easeOutCubic = 1 - Math.pow(1 - progress, 3);
        const currentCount = Math.floor(startValue + (end - startValue) * easeOutCubic);

        setCount(currentCount);

        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          setCount(end);
        }
      };

      requestAnimationFrame(animate);
    }, delay);

    return () => clearTimeout(timeout);
  }, [end, duration, delay, enabled]);

  return count;
};
```

**Usage in Dashboard:**

```tsx
// In Dashboard component
const animatedTotalSolved = useCountUp({
  end: profileData?.totalSolved || 0,
  duration: 1200,
  delay: 0,
  enabled: !loading
});

const animatedEasySolved = useCountUp({
  end: profileData?.easySolved || 0,
  duration: 1000,
  delay: 100,
  enabled: !loading
});

const animatedMediumSolved = useCountUp({
  end: profileData?.mediumSolved || 0,
  duration: 1000,
  delay: 200,
  enabled: !loading
});

const animatedHardSolved = useCountUp({
  end: profileData?.hardSolved || 0,
  duration: 1000,
  delay: 300,
  enabled: !loading
});

// Then render with animated values
<span className="text-4xl font-bold">{animatedTotalSolved}</span>
```

**Staggered Timing:**
- Total solved: starts immediately (0ms delay)
- Easy count: starts 100ms later
- Medium count: starts 200ms later
- Hard count: starts 300ms later
- Creates a cascading effect that feels polished

---

### 3. Badge Fade-In Sequence

**Implementation:**

Add staggered fade-in animation to each badge:

```tsx
// In badges render section
{badgesData?.badges && badgesData.badges.length > 0 ? (
  <div className="grid grid-cols-2 gap-3">
    {badgesData.badges.slice(0, 4).map((badge, index) => (
      <div
        key={badge.id}
        className="flex items-center gap-2 p-2 rounded-lg opacity-0 animate-fade-in"
        style={{
          animationDelay: `${index * 100}ms`,
          animationFillMode: 'forwards'
        }}
      >
        {/* existing badge content */}
      </div>
    ))}
  </div>
) : (
  // empty state
)}
```

**Animation Definition** (already exists in tailwind.config.ts):

```ts
// tailwind.config.ts already has:
"fade-in": {
  from: { opacity: "0", transform: "translateY(10px)" },
  to: { opacity: "1", transform: "translateY(0)" },
}
```

**Behavior:**
- Each badge starts invisible and 10px below final position
- Fades in and slides up over 500ms
- 100ms delay between each badge (0ms, 100ms, 200ms, 300ms)
- Creates a smooth sequential appearance

---

### 4. Streak Flame Pulse Animation

**Implementation:**

Add pulse animation to flame icon when current streak > 0:

```tsx
// In SubmissionHeatmap component (where streak is displayed)
<div className="flex items-center gap-1.5">
  <Flame
    className={`w-4 h-4 text-primary ${
      streak.currentStreak > 0 ? 'animate-pulse-flame' : ''
    }`}
  />
  <span className="text-sm font-medium">{streak.currentStreak}</span>
  <span className="text-xs text-muted-foreground">day streak</span>
</div>
```

**Add Animation to tailwind.config.ts:**

```ts
keyframes: {
  // ... existing keyframes
  "pulse-flame": {
    "0%, 100%": {
      transform: "scale(1)",
      filter: "drop-shadow(0 0 0px hsl(var(--primary)))"
    },
    "50%": {
      transform: "scale(1.1)",
      filter: "drop-shadow(0 0 8px hsl(var(--primary)))"
    },
  },
},
animation: {
  // ... existing animations
  "pulse-flame": "pulse-flame 2s ease-in-out infinite",
}
```

**Behavior:**
- Flame gently scales from 1.0 → 1.1 → 1.0 over 2 seconds
- Adds a soft glow effect using drop-shadow
- Only animates when streak > 0
- Infinite loop, subtle and non-distracting

---

## New Content Sections

### 5. Quick Stats Bar

**Location:** Between user header and main stats cards

**Layout:**

```tsx
{/* Quick Stats Bar - NEW */}
<div className="max-w-4xl mx-auto px-4 py-2">
  <div className="flex items-center justify-center gap-6 px-6 py-3 rounded-full bg-card/50 border border-border/50 backdrop-blur-sm">
    {/* Ranking */}
    <div className="flex items-center gap-2">
      <Trophy className="w-4 h-4 text-muted-foreground" />
      <span className="text-sm text-muted-foreground">Rank:</span>
      <span className="text-sm font-semibold">
        {profileData?.ranking?.toLocaleString() || 'N/A'}
      </span>
    </div>

    {/* Divider */}
    <div className="w-px h-4 bg-border" />

    {/* Reputation */}
    <div className="flex items-center gap-2">
      <Star className="w-4 h-4 text-muted-foreground" />
      <span className="text-sm text-muted-foreground">Rep:</span>
      <span className="text-sm font-semibold">
        {profileData?.reputation?.toLocaleString() || '0'}
      </span>
    </div>

    {/* Divider */}
    <div className="w-px h-4 bg-border" />

    {/* Active Days */}
    <div className="flex items-center gap-2">
      <Calendar className="w-4 h-4 text-muted-foreground" />
      <span className="text-sm text-muted-foreground">Active Days:</span>
      <span className="text-sm font-semibold">
        {calendarData?.totalActiveDays || 0}
      </span>
    </div>
  </div>
</div>
```

**Styling Details:**
- Pill-shaped container (rounded-full)
- Semi-transparent background with backdrop blur
- Icons in muted color, values in bold
- Dividers between each stat
- Centered on page, horizontally scrollable on mobile

**Responsive Behavior:**

```tsx
// Mobile version (< 768px)
<div className="flex md:hidden overflow-x-auto gap-4 px-6 py-3 rounded-full bg-card/50 border border-border/50 backdrop-blur-sm scrollbar-thin">
  {/* Stats without dividers, side-scrollable */}
</div>

// Desktop version (≥ 768px)
<div className="hidden md:flex items-center justify-center gap-6 px-6 py-3 rounded-full bg-card/50 border border-border/50 backdrop-blur-sm">
  {/* Stats with dividers */}
</div>
```

**Count-Up Animation:**

```tsx
const animatedRanking = useCountUp({
  end: profileData?.ranking || 0,
  duration: 1500,
  delay: 400,
  enabled: !loading
});

const animatedReputation = useCountUp({
  end: profileData?.reputation || 0,
  duration: 1500,
  delay: 500,
  enabled: !loading
});

const animatedActiveDays = useCountUp({
  end: calendarData?.totalActiveDays || 0,
  duration: 1500,
  delay: 600,
  enabled: !loading
});
```

---

### 6. Expanded Recent Submissions (5 → 10)

**Changes:**

1. **Increase displayed count:**

```tsx
// Change from slice(0, 5) to slice(0, 10)
{profileData?.recentSubmissions.slice(0, 10).map((submission, index) => (
  // ...
))}
```

2. **Add difficulty badge to each submission:**

First, we need to fetch difficulty data. This requires enhancing the backend or storing difficulty in submissions. For now, we'll add a placeholder approach:

```tsx
// Helper function (add to Dashboard.tsx)
const getDifficultyColor = (difficulty?: string) => {
  if (!difficulty) return 'bg-muted text-muted-foreground';
  switch (difficulty.toLowerCase()) {
    case 'easy':
      return 'bg-easy/20 text-easy';
    case 'medium':
      return 'bg-medium/20 text-medium';
    case 'hard':
      return 'bg-hard/20 text-hard';
    default:
      return 'bg-muted text-muted-foreground';
  }
};

// Updated submission render
<a
  key={index}
  href={`https://leetcode.com/problems/${submission.titleSlug}`}
  target="_blank"
  rel="noopener noreferrer"
  className="flex items-center justify-between p-3 rounded-lg hover:bg-card-hover transition-all duration-200 hover:scale-[1.01] group"
>
  <div className="flex items-center gap-3">
    <div className="w-2 h-2 rounded-full bg-primary" />
    <span className="font-medium group-hover:text-primary transition-colors">
      {submission.title}
    </span>
    {/* NEW: Difficulty badge */}
    {submission.difficulty && (
      <span className={`
        px-2 py-0.5 rounded-full text-xs font-medium
        ${getDifficultyColor(submission.difficulty)}
      `}>
        {submission.difficulty}
      </span>
    )}
  </div>
  <span className="text-sm text-muted-foreground">
    {formatTimestamp(submission.timestamp)}
  </span>
</a>
```

**Note:** The `difficulty` field doesn't currently exist in `recentSubmissions`. We have two options:

**Option A:** Fetch difficulty from LeetCode API when ingesting profile
**Option B:** Show submissions without difficulty badges for now

Recommendation: **Option B for now** (ship quickly), then add difficulty in a follow-up if needed.

**Simplified Implementation (No Difficulty Badge):**

```tsx
// Just increase to 10 submissions
{profileData?.recentSubmissions.slice(0, 10).map((submission, index) => (
  <a
    key={index}
    href={`https://leetcode.com/problems/${submission.titleSlug}`}
    target="_blank"
    rel="noopener noreferrer"
    className="flex items-center justify-between p-3 rounded-lg
               hover:bg-card-hover transition-all duration-200
               hover:scale-[1.01] group"
  >
    <div className="flex items-center gap-3">
      <div className="w-2 h-2 rounded-full bg-primary" />
      <span className="font-medium group-hover:text-primary transition-colors">
        {submission.title}
      </span>
    </div>
    <span className="text-sm text-muted-foreground">
      {formatTimestamp(submission.timestamp)}
    </span>
  </a>
))}
```

**Card Title Update:**

```tsx
<h2 className="text-sm text-muted-foreground mb-4">
  recent accepted • {Math.min(profileData?.recentSubmissions.length || 0, 10)}
</h2>
```

---

### 7. Problem Difficulty Progress Bars

**Location:** New card in stats grid (replace or sit alongside badges)

**Decision:** Add as a third card in a new row (keep badges, add this below)

**Layout:**

```tsx
{/* NEW: Difficulty Progress Card */}
<div className="relative bg-card rounded-xl border border-border p-5
                transition-all duration-200 hover:scale-[1.02]
                hover:shadow-lg hover:shadow-primary/10 hover:border-primary/30">
  <h2 className="text-sm text-muted-foreground mb-4">problem difficulty</h2>

  <div className="space-y-4">
    {/* Easy Progress */}
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-easy font-medium">Easy</span>
        <span className="text-xs text-muted-foreground">
          {profileData?.easySolved || 0} / {profileData?.totalQuestions ?
            Math.floor(profileData.totalQuestions * 0.36) : 827}
        </span>
      </div>
      <div className="h-2 bg-muted/30 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-easy to-easy/80 rounded-full
                     transition-all duration-1000 ease-out"
          style={{
            width: `${Math.min((profileData?.easySolved || 0) / 827 * 100, 100)}%`
          }}
        />
      </div>
    </div>

    {/* Medium Progress */}
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-medium font-medium">Medium</span>
        <span className="text-xs text-muted-foreground">
          {profileData?.mediumSolved || 0} / {profileData?.totalQuestions ?
            Math.floor(profileData.totalQuestions * 0.47) : 1728}
        </span>
      </div>
      <div className="h-2 bg-muted/30 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-medium to-medium/80 rounded-full
                     transition-all duration-1000 ease-out"
          style={{
            width: `${Math.min((profileData?.mediumSolved || 0) / 1728 * 100, 100)}%`,
            transitionDelay: '100ms'
          }}
        />
      </div>
    </div>

    {/* Hard Progress */}
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-hard font-medium">Hard</span>
        <span className="text-xs text-muted-foreground">
          {profileData?.hardSolved || 0} / {profileData?.totalQuestions ?
            Math.floor(profileData.totalQuestions * 0.17) : 739}
        </span>
      </div>
      <div className="h-2 bg-muted/30 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-hard to-hard/80 rounded-full
                     transition-all duration-1000 ease-out"
          style={{
            width: `${Math.min((profileData?.hardSolved || 0) / 739 * 100, 100)}%`,
            transitionDelay: '200ms'
          }}
        />
      </div>
    </div>

    {/* Overall completion percentage */}
    <div className="pt-2 border-t border-border/50">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Total Progress</span>
        <span className="text-sm font-semibold">
          {profileData?.totalSolved || 0} / {profileData?.totalQuestions || 3294}
          <span className="text-xs text-muted-foreground ml-2">
            ({((profileData?.totalSolved || 0) / (profileData?.totalQuestions || 3294) * 100).toFixed(1)}%)
          </span>
        </span>
      </div>
    </div>
  </div>
</div>
```

**Animation Details:**
- Bars animate from 0 → actual width on component mount
- 1000ms duration with ease-out timing
- Staggered by 100ms each (easy → medium → hard)
- Gradient fill for visual depth

**Grid Layout Update:**

```tsx
{/* Stats Row - Update to 3 columns on desktop */}
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
  {/* Solved Card */}
  {/* ... */}

  {/* Badges Card */}
  {/* ... */}

  {/* NEW: Difficulty Progress Card */}
  {/* ... */}
</div>
```

**Alternative:** If we want to keep the 2-column layout:

```tsx
{/* Stats Row 1 */}
<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
  {/* Solved Card */}
  {/* Badges Card */}
</div>

{/* Stats Row 2 - NEW */}
<div className="grid grid-cols-1 gap-4">
  {/* Difficulty Progress Card (full width) */}
</div>
```

Recommendation: **Full-width card** below the 2-column grid looks cleaner.

---

### 8. Enhanced Streak Visualization (Flame Trail)

**Location:** Inside the activity heatmap card, next to current streak number

**Implementation:**

```tsx
// In SubmissionHeatmap component
{streak && displayYear === year && (
  <div className="flex items-center gap-4">
    {/* Current Streak with Flame Trail */}
    <div className="flex items-center gap-1.5">
      <div className="flex items-center">
        {/* Flame Trail - only show if streak >= 3 */}
        {streak.currentStreak >= 3 && (
          <div className="flex items-center gap-0.5 mr-1">
            {Array.from({ length: Math.min(streak.currentStreak, 5) }).map((_, i, arr) => (
              <Flame
                key={i}
                className="w-3 h-3 text-primary"
                style={{
                  opacity: 1 - (i / arr.length) * 0.6, // Fade from 100% to 40%
                  transform: `scale(${1 - (i / arr.length) * 0.3})`, // Shrink from 100% to 70%
                }}
              />
            ))}
          </div>
        )}
        {/* Main Flame with Pulse */}
        <Flame
          className={`w-4 h-4 text-primary ${
            streak.currentStreak > 0 ? 'animate-pulse-flame' : ''
          }`}
        />
      </div>
      <span className="text-sm font-medium">{streak.currentStreak}</span>
      <span className="text-xs text-muted-foreground">day streak</span>
    </div>

    {/* Longest Streak */}
    <div className="flex items-center gap-1.5">
      <Trophy className="w-4 h-4 text-muted-foreground" />
      <span className="text-sm font-medium">{streak.longestStreak}</span>
      <span className="text-xs text-muted-foreground">longest</span>
    </div>
  </div>
)}
```

**Behavior:**
- Shows up to 5 trailing flames when streak ≥ 3
- Flames fade in opacity: 100% → 70% → 55% → 40% → 25%
- Flames shrink in size: 100% → 85% → 70% → 55% → 40%
- Creates a trailing "fire" effect that visualizes momentum
- Main flame still pulses with animation

---

## Updated Dashboard Structure

### Visual Hierarchy (Top to Bottom):

1. **User Info Header** (existing)
   - Avatar, name, university, LeetCode link
   - Refresh button with timestamp

2. **Quick Stats Bar** (NEW)
   - Ranking, reputation, active days
   - Pill-shaped, centered, with dividers

3. **Stats Cards Grid** (2 columns on desktop)
   - Solved card (with count-up animation)
   - Badges card (with sequential fade-in)

4. **Difficulty Progress Card** (NEW, full width)
   - Three animated progress bars
   - Total completion percentage

5. **Activity Heatmap** (existing, enhanced)
   - Streak with flame trail effect
   - Pulse animation on main flame

6. **Recent Submissions** (expanded to 10)
   - Hover scale effect
   - Optional difficulty badges (future enhancement)

---

## Technical Implementation Details

### New Files to Create:

1. **`frontend/src/hooks/useCountUp.ts`**
   - Reusable count-up animation hook
   - Handles easing, delays, and completion

### Files to Modify:

1. **`frontend/src/pages/Dashboard.tsx`**
   - Add useCountUp hook for all numeric stats
   - Add Quick Stats Bar component
   - Add Difficulty Progress Card component
   - Update recent submissions slice(0, 5) → slice(0, 10)
   - Add hover effects to all cards
   - Add fade-in animations to badges

2. **`frontend/src/components/dashboard/SubmissionHeatmap.tsx`**
   - Add flame trail visualization for streaks ≥ 3
   - Add pulse animation to main flame icon

3. **`frontend/tailwind.config.ts`**
   - Add `pulse-flame` keyframe and animation

4. **`frontend/src/index.css`** (if needed)
   - Add any custom animations or utilities

### New Imports Needed:

```tsx
// Dashboard.tsx
import { Trophy, Star, Calendar } from 'lucide-react';
import { useCountUp } from '@/hooks/useCountUp';
```

---

## Animation Performance Considerations

### Best Practices:

1. **Use CSS transforms over other properties**
   - `transform: scale()` is GPU-accelerated
   - Avoid animating `width`, `height`, `margin` (causes reflow)

2. **Limit simultaneous animations**
   - Count-up animations use RAF (requestAnimationFrame), efficient
   - Stagger start times to avoid janky performance

3. **Disable animations on low-end devices** (optional future enhancement):

```tsx
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const duration = prefersReducedMotion ? 0 : 1200;
```

4. **Only animate visible elements**
   - Count-up hook has `enabled` flag
   - Don't animate while `loading` is true

---

## Responsive Design Considerations

### Mobile Adjustments:

1. **Quick Stats Bar:**
   - Horizontal scroll on mobile
   - Remove dividers, add spacing
   - Stack vertically if screen < 480px

2. **Stats Grid:**
   - Single column on mobile (<768px)
   - Cards maintain hover effects (tap on mobile)

3. **Difficulty Progress Card:**
   - Full width on all screen sizes
   - Progress bars stack vertically (already responsive)

4. **Recent Submissions:**
   - Reduce padding on mobile
   - Truncate long problem titles with ellipsis

```tsx
// Mobile truncation
<span className="font-medium group-hover:text-primary transition-colors
                 max-w-[200px] truncate">
  {submission.title}
</span>
```

---

## Testing Checklist

### Visual Testing:

- [ ] Cards scale smoothly on hover (no jank)
- [ ] Hover shadows appear correctly
- [ ] Border glow transitions smoothly
- [ ] Count-up animations complete at correct final values
- [ ] Badge fade-in sequence looks smooth (no flicker)
- [ ] Flame pulse animation is subtle and smooth
- [ ] Flame trail appears for streaks ≥ 3
- [ ] Progress bars animate from 0 → correct width

### Functional Testing:

- [ ] Count-up animations only run once on mount
- [ ] Animations don't run while page is loading
- [ ] Quick stats bar displays correct values
- [ ] Ranking, reputation, active days are accurate
- [ ] Recent submissions show 10 items (if available)
- [ ] Difficulty progress bars calculate % correctly
- [ ] Streak visualization updates based on real data
- [ ] All hover effects work on desktop
- [ ] Tap effects work on mobile/tablet

### Performance Testing:

- [ ] Animations run at 60fps (no dropped frames)
- [ ] Count-up animations don't block UI
- [ ] Multiple simultaneous animations don't cause lag
- [ ] Page loads quickly despite animations

### Responsive Testing:

- [ ] Quick stats bar scrolls horizontally on mobile
- [ ] Stats grid switches to single column on mobile
- [ ] Cards maintain proper spacing on all screen sizes
- [ ] Text truncates properly on small screens
- [ ] Touch interactions work smoothly

---

## Success Criteria

This enhancement is complete when:

✅ **Visual polish is applied**
- All cards have hover effects (scale, shadow, border glow)
- Transitions are smooth (200ms duration)
- Cards feel interactive and premium

✅ **Animations work correctly**
- Numbers count up from 0 → final value on page load
- Badges fade in sequentially with 100ms delays
- Flame icon pulses when streak > 0
- Flame trail appears for streaks ≥ 3
- Progress bars animate on mount

✅ **New content is displayed**
- Quick stats bar shows ranking, reputation, active days
- Difficulty progress card displays all 3 bars + total %
- Recent submissions expanded from 5 → 10

✅ **Performance is maintained**
- Animations run smoothly at 60fps
- No layout shifts or janky behavior
- Page loads quickly

✅ **Responsive design works**
- All components adapt to mobile screens
- Touch interactions feel natural
- Content is readable on all devices

---

## Future Enhancements (Out of Scope)

**Not included in this design, but could be added later:**

1. **Difficulty badges on recent submissions**
   - Requires backend changes to fetch/store difficulty
   - Would add Easy/Medium/Hard pills next to each submission

2. **Animated streak calendar**
   - Mini 7-day calendar showing last week's activity
   - Checkmarks or flames for each completed day

3. **Acceptance rate stat**
   - Show total submissions vs accepted
   - Would require additional API data

4. **Interactive progress bars**
   - Click to see detailed breakdown by topic
   - Hover to see specific problem counts

5. **Celebrate milestones**
   - Confetti animation when hitting 50, 100, 250, 500 problems
   - Special badge or notification

6. **Dark/Light theme toggle**
   - Already has dark theme, could add light mode
   - Smooth transition between themes

---

## Implementation Order

**Phase 1: Core Animations** (Day 1)
1. Create `useCountUp` hook
2. Add count-up animations to all numeric stats
3. Add hover effects to all cards
4. Add badge fade-in sequence
5. Add flame pulse animation

**Phase 2: New Content** (Day 1-2)
1. Add Quick Stats Bar component
2. Add Difficulty Progress Card component
3. Update recent submissions count to 10
4. Add flame trail to streak visualization

**Phase 3: Polish & Testing** (Day 2)
1. Add responsive adjustments for mobile
2. Test all animations on different devices
3. Fix any performance issues
4. Verify all hover states work correctly

---

## Related Issues

- Builds on existing dashboard implementation
- Complements #29 (refresh button) and #31 (heatmap)

---

## Conclusion

This design enhances the dashboard with sleek, minimal animations and additional informative content while maintaining the exact same layout structure. The improvements make the dashboard feel more premium, interactive, and engaging without being overwhelming.

**Key Design Decisions:**
1. Subtle animations that delight without distracting
2. Count-up animations create satisfying feedback on load
3. Hover effects make cards feel interactive
4. Quick stats bar adds valuable info without cluttering
5. Difficulty progress bars visualize completion clearly
6. Flame trail effect makes streaks feel rewarding
7. Expanded recent submissions provide more context
8. All animations are performant and GPU-accelerated

**Next Steps:**
1. Review and approve this design
2. Implement Phase 1 (core animations)
3. Implement Phase 2 (new content)
4. Test and polish (Phase 3)
5. Deploy to production
