# Animated Map Onboarding Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace current step-based onboarding with an animated horizontal map/journey where users progress through 3D button-style nodes connected by illuminating SVG path lines, with smooth camera panning between steps.

**Architecture:** Single continuous scene with SVG path layer, React node components positioned along horizontal axis, and transform-based viewport camera that pans to center active node. All existing data capture, validation, and Firebase writes remain unchanged - only presentation layer is modified.

**Tech Stack:** React, TypeScript, Tailwind CSS, SVG (no new dependencies), existing Firebase Functions (untouched)

**Non-Negotiables:**
- Zero changes to `/firebase-functions` directory
- Zero changes to Firestore schema, paths, or rules
- All existing data validation and storage logic must remain identical
- Same fields collected and stored exactly as before
- No breaking changes to auth, routing, or leaderboard

**Design Constraints:**
- Colors: Gray + Orange only (existing theme)
- Inactive path: light gray (`hsl(var(--border))`)
- Active path: orange (`hsl(var(--primary))`)
- Nodes: 3D button style with subtle orange pulse when active
- Animations: Stroke animation for lines (500ms), camera pan (700ms)

---

## Task 1: Create MapNode Component (3D Button Checkpoint)

**Files:**
- Create: `frontend/src/components/onboarding/MapNode.tsx`

**Step 1: Create MapNode component with 3D button styling**

```tsx
import { cn } from "@/lib/utils";
import { Mail, User, Code } from "lucide-react";

interface MapNodeProps {
  step: 1 | 2 | 3;
  isActive: boolean;
  isCompleted: boolean;
  label: string;
}

const STEP_ICONS = {
  1: Mail,
  2: User,
  3: Code,
} as const;

const MapNode = ({ step, isActive, isCompleted, label }: MapNodeProps) => {
  const Icon = STEP_ICONS[step];

  return (
    <div className="flex flex-col items-center gap-3 relative">
      {/* 3D Button Node */}
      <button
        disabled
        className={cn(
          "w-24 h-24 rounded-2xl flex items-center justify-center relative",
          "transition-all duration-300",
          // 3D effect with shadows
          "shadow-[0_6px_0_0_rgba(0,0,0,0.3)]",
          // Base state (inactive, not completed)
          !isActive && !isCompleted && [
            "bg-gradient-to-b from-[hsl(var(--card))] to-[hsl(var(--muted))]",
            "border-2 border-[hsl(var(--border))]",
          ],
          // Completed state
          isCompleted && [
            "bg-gradient-to-b from-[hsl(var(--primary)/0.9)] to-[hsl(var(--primary)/0.7)]",
            "border-2 border-[hsl(var(--primary))]",
            "shadow-[0_6px_0_0_hsl(var(--primary)/0.3)]",
          ],
          // Active state with pulse
          isActive && [
            "bg-gradient-to-b from-[hsl(var(--primary))] to-[hsl(var(--primary)/0.8)]",
            "border-2 border-[hsl(var(--primary))]",
            "shadow-[0_6px_0_0_hsl(var(--primary)/0.4)]",
            "animate-pulse-glow",
          ]
        )}
      >
        <Icon
          className={cn(
            "w-10 h-10",
            isActive || isCompleted ? "text-primary-foreground" : "text-muted-foreground"
          )}
        />
      </button>

      {/* Label */}
      <span
        className={cn(
          "text-sm font-medium",
          isActive || isCompleted ? "text-foreground" : "text-muted-foreground"
        )}
      >
        {label}
      </span>
    </div>
  );
};

export default MapNode;
```

**Step 2: Add pulse-glow animation to Tailwind config**

Modify: `frontend/tailwind.config.ts:69-87`

Add after existing keyframes:

```typescript
"pulse-glow": {
  "0%, 100%": {
    boxShadow: "0 0 20px 0 hsl(var(--primary) / 0.4), 0 6px 0 0 hsl(var(--primary) / 0.4)",
  },
  "50%": {
    boxShadow: "0 0 30px 5px hsl(var(--primary) / 0.6), 0 6px 0 0 hsl(var(--primary) / 0.4)",
  },
},
```

Add to animation:

```typescript
"pulse-glow": "pulse-glow 2s ease-in-out infinite",
```

**Step 3: Test MapNode in isolation**

Create temporary test file: `frontend/src/components/onboarding/MapNode.test.tsx`

```tsx
import MapNode from "./MapNode";

// Visual test component (delete after verification)
const MapNodeTest = () => (
  <div className="min-h-screen bg-background p-8 flex gap-8 items-center justify-center">
    <MapNode step={1} isActive={false} isCompleted={false} label="Email" />
    <MapNode step={2} isActive={true} isCompleted={false} label="Profile" />
    <MapNode step={3} isActive={false} isCompleted={true} label="LeetCode" />
  </div>
);

export default MapNodeTest;
```

**Step 4: Verify visual appearance**

Run: `npm run dev`
- Temporarily import MapNodeTest in a route
- Check: 3D button appearance, shadows, glow animation on active node
- Verify: Orange pulse is subtle and smooth
- Delete: MapNodeTest file after verification

**Step 5: Commit**

```bash
git add frontend/src/components/onboarding/MapNode.tsx frontend/tailwind.config.ts
git commit -m "feat(onboarding): add 3D button-style MapNode component with pulse glow"
```

---

## Task 2: Create MapSVG Component (Path Lines)

**Files:**
- Create: `frontend/src/components/onboarding/MapSVG.tsx`

**Step 1: Create MapSVG with two path segments**

```tsx
import { cn } from "@/lib/utils";

interface MapSVGProps {
  completedSteps: Set<number>;
  containerWidth: number; // Total map width
  nodeSpacing: number; // Distance between nodes
}

const MapSVG = ({ completedSteps, containerWidth, nodeSpacing }: MapSVGProps) => {
  // Calculate line positions (centered vertically, connect node centers)
  const startX = nodeSpacing / 2; // First node center
  const line1EndX = startX + nodeSpacing; // Second node center
  const line2EndX = line1EndX + nodeSpacing; // Third node center
  const y = 48; // Vertical center (half of node height 96px)

  return (
    <svg
      className="absolute top-12 left-0 pointer-events-none"
      width={containerWidth}
      height="96"
      style={{ zIndex: 0 }}
    >
      {/* Line 1: Email → Profile */}
      <g>
        {/* Background line (always gray) */}
        <line
          x1={startX}
          y1={y}
          x2={line1EndX}
          y2={y}
          stroke="hsl(var(--border))"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Animated overlay (orange when step 1 completed) */}
        <line
          x1={startX}
          y1={y}
          x2={line1EndX}
          y2={y}
          stroke="hsl(var(--primary))"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={nodeSpacing}
          strokeDashoffset={completedSteps.has(1) ? 0 : nodeSpacing}
          className={cn(
            "transition-all duration-500 ease-out",
            completedSteps.has(1) && "drop-shadow-[0_0_8px_hsl(var(--primary)/0.6)]"
          )}
        />
      </g>

      {/* Line 2: Profile → LeetCode */}
      <g>
        {/* Background line (always gray) */}
        <line
          x1={line1EndX}
          y1={y}
          x2={line2EndX}
          y2={y}
          stroke="hsl(var(--border))"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Animated overlay (orange when step 2 completed) */}
        <line
          x1={line1EndX}
          y1={y}
          x2={line2EndX}
          y2={y}
          stroke="hsl(var(--primary))"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={nodeSpacing}
          strokeDashoffset={completedSteps.has(2) ? 0 : nodeSpacing}
          className={cn(
            "transition-all duration-500 ease-out",
            completedSteps.has(2) && "drop-shadow-[0_0_8px_hsl(var(--primary)/0.6)]"
          )}
        />
      </g>
    </svg>
  );
};

export default MapSVG;
```

**Step 2: Test line animation in isolation**

Create temporary test: `frontend/src/components/onboarding/MapSVG.test.tsx`

```tsx
import { useState } from "react";
import MapSVG from "./MapSVG";
import { Button } from "@/components/ui/button";

const MapSVGTest = () => {
  const [completed, setCompleted] = useState(new Set<number>());

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="relative w-[1800px] h-[200px] mx-auto">
        <MapSVG completedSteps={completed} containerWidth={1800} nodeSpacing={600} />
      </div>
      <div className="flex gap-4 justify-center mt-8">
        <Button onClick={() => setCompleted(new Set([1]))}>Complete Step 1</Button>
        <Button onClick={() => setCompleted(new Set([1, 2]))}>Complete Step 2</Button>
        <Button onClick={() => setCompleted(new Set())}>Reset</Button>
      </div>
    </div>
  );
};

export default MapSVGTest;
```

**Step 3: Verify stroke animation**

Run: `npm run dev`
- Import MapSVGTest temporarily
- Click buttons and watch line animate from gray to orange
- Verify: Smooth 500ms stroke draw animation
- Verify: Orange glow effect on completed lines
- Delete: Test file after verification

**Step 4: Commit**

```bash
git add frontend/src/components/onboarding/MapSVG.tsx
git commit -m "feat(onboarding): add SVG path lines with stroke-dashoffset animation"
```

---

## Task 3: Create OnboardingMap Component (Camera & Layout)

**Files:**
- Create: `frontend/src/components/onboarding/OnboardingMap.tsx`

**Step 1: Create OnboardingMap with camera viewport**

```tsx
import { ReactNode } from "react";
import MapNode from "./MapNode";
import MapSVG from "./MapSVG";
import { cn } from "@/lib/utils";

interface OnboardingMapProps {
  currentStep: 1 | 2 | 3;
  completedSteps: Set<number>;
  children: ReactNode; // Step content (form)
}

const NODE_SPACING = 600; // px between nodes
const MAP_WIDTH = NODE_SPACING * 3; // Total map width
const STEP_LABELS = ["Email", "Profile", "LeetCode"];

const OnboardingMap = ({ currentStep, completedSteps, children }: OnboardingMapProps) => {
  // Calculate camera translation to center active node
  const cameraOffset = -(currentStep - 1) * NODE_SPACING + (typeof window !== 'undefined' ? window.innerWidth : 1024) / 2 - NODE_SPACING / 2;

  return (
    <div className="w-full h-full overflow-hidden relative">
      {/* Camera viewport */}
      <div
        className={cn(
          "transition-transform duration-700 ease-in-out",
          "w-full h-full"
        )}
        style={{
          transform: `translateX(${cameraOffset}px)`,
        }}
      >
        {/* Map container */}
        <div
          className="relative h-full"
          style={{ width: `${MAP_WIDTH}px` }}
        >
          {/* SVG Path Layer */}
          <MapSVG
            completedSteps={completedSteps}
            containerWidth={MAP_WIDTH}
            nodeSpacing={NODE_SPACING}
          />

          {/* Nodes Layer */}
          <div className="absolute top-0 left-0 w-full flex items-start pt-12">
            {[1, 2, 3].map((step) => (
              <div
                key={step}
                className="flex-shrink-0"
                style={{ width: `${NODE_SPACING}px` }}
              >
                <div className="flex justify-center">
                  <MapNode
                    step={step as 1 | 2 | 3}
                    isActive={currentStep === step}
                    isCompleted={completedSteps.has(step)}
                    label={STEP_LABELS[step - 1]}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Content Layer (positioned at active node) */}
          <div className="absolute top-48 left-0 w-full">
            <div
              className="absolute"
              style={{
                left: `${(currentStep - 1) * NODE_SPACING}px`,
                width: `${NODE_SPACING}px`,
              }}
            >
              <div className="flex justify-center px-8">
                <div className="w-full max-w-md">
                  {children}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingMap;
```

**Step 2: Test camera panning**

Create temporary test: `frontend/src/components/onboarding/OnboardingMap.test.tsx`

```tsx
import { useState } from "react";
import OnboardingMap from "./OnboardingMap";
import { Button } from "@/components/ui/button";

const OnboardingMapTest = () => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [completed, setCompleted] = useState(new Set<number>());

  const handleNext = () => {
    if (step < 3) {
      setCompleted((prev) => new Set([...prev, step]));
      setStep((step + 1) as 1 | 2 | 3);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <OnboardingMap currentStep={step} completedSteps={completed}>
        <div className="bg-card p-8 rounded-lg border border-border">
          <h2 className="text-2xl font-bold mb-4">Step {step}</h2>
          <p className="text-muted-foreground mb-6">Content for step {step}</p>
          <Button onClick={handleNext} disabled={step === 3}>
            Next
          </Button>
        </div>
      </OnboardingMap>
    </div>
  );
};

export default OnboardingMapTest;
```

**Step 3: Verify camera and animations**

Run: `npm run dev`
- Import OnboardingMapTest temporarily
- Click "Next" and verify:
  - Camera pans smoothly to next node (700ms)
  - Path line animates orange (500ms)
  - Active node pulse starts on new node
  - Previous node stops pulsing and becomes orange (completed)
- Delete: Test file after verification

**Step 4: Commit**

```bash
git add frontend/src/components/onboarding/OnboardingMap.tsx
git commit -m "feat(onboarding): add camera viewport with smooth horizontal panning"
```

---

## Task 4: Add Responsive Mobile Layout

**Files:**
- Modify: `frontend/src/components/onboarding/OnboardingMap.tsx:10-15`

**Step 1: Add responsive node spacing**

Replace constants at top of OnboardingMap.tsx:

```tsx
// Responsive node spacing
const NODE_SPACING_DESKTOP = 600;
const NODE_SPACING_MOBILE = 400;
const useNodeSpacing = () => {
  const [spacing, setSpacing] = useState(
    typeof window !== 'undefined' && window.innerWidth < 768
      ? NODE_SPACING_MOBILE
      : NODE_SPACING_DESKTOP
  );

  useEffect(() => {
    const handleResize = () => {
      setSpacing(window.innerWidth < 768 ? NODE_SPACING_MOBILE : NODE_SPACING_DESKTOP);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return spacing;
};
```

**Step 2: Update component to use responsive spacing**

Modify: `frontend/src/components/onboarding/OnboardingMap.tsx:22-24`

Replace:

```tsx
const OnboardingMap = ({ currentStep, completedSteps, children }: OnboardingMapProps) => {
  const nodeSpacing = useNodeSpacing();
  const MAP_WIDTH = nodeSpacing * 3;

  // Calculate camera translation to center active node
  const cameraOffset = -(currentStep - 1) * nodeSpacing + (typeof window !== 'undefined' ? window.innerWidth : 1024) / 2 - nodeSpacing / 2;
```

And update all references from `NODE_SPACING` to `nodeSpacing`.

**Step 3: Add mobile-specific node scaling**

Modify: `frontend/src/components/onboarding/MapNode.tsx:28-30`

Add responsive class:

```tsx
className={cn(
  "w-24 h-24 md:w-24 md:h-24 sm:w-20 sm:h-20", // Smaller on mobile
  "rounded-2xl flex items-center justify-center relative",
  // ... rest of classes
)}
```

**Step 4: Test on mobile viewport**

Run: `npm run dev`
- Open browser dev tools, switch to mobile viewport (375px)
- Verify: Nodes are closer together, slightly smaller
- Verify: Camera still centers active node correctly
- Verify: Animations still smooth
- Test on tablet (768px) and desktop (1024px+)

**Step 5: Commit**

```bash
git add frontend/src/components/onboarding/OnboardingMap.tsx frontend/src/components/onboarding/MapNode.tsx
git commit -m "feat(onboarding): add responsive mobile layout with scaled nodes"
```

---

## Task 5: Integrate OnboardingMap into Main Onboarding Page

**Files:**
- Modify: `frontend/src/pages/Onboarding.tsx:1-79`

**Step 1: Add completedSteps state**

Modify: `frontend/src/pages/Onboarding.tsx:14-16`

Add new state after existing state:

```tsx
const [currentStep, setCurrentStep] = useState<OnboardingStep>(1);
const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
```

**Step 2: Update step handlers to track completion**

Modify: `frontend/src/pages/Onboarding.tsx:28-40`

Replace handlers:

```tsx
const handleEmailVerified = (email: string) => {
  setVerifiedEmail(email);
  setCompletedSteps((prev) => new Set([...prev, 1]));
  // Small delay to let animation complete before step change
  setTimeout(() => setCurrentStep(2), 500);
};

const handleProfileComplete = () => {
  setCompletedSteps((prev) => new Set([...prev, 2]));
  setTimeout(() => {
    navigate("/verify-leetcode", { replace: true });
  }, 500);
};

const handleLeetCodeComplete = () => {
  setCompletedSteps((prev) => new Set([...prev, 3]));
  setTimeout(() => {
    navigate("/dashboard", { replace: true });
  }, 500);
};
```

**Step 3: Replace JSX with OnboardingMap**

Modify: `frontend/src/pages/Onboarding.tsx:43-76`

Replace entire return block:

```tsx
return (
  <div className="min-h-screen bg-background flex flex-col">
    {/* Simplified header */}
    <header className="border-b border-border py-4 px-4 z-10">
      <div className="max-w-md mx-auto flex items-center justify-between">
        <span className="text-sm text-muted-foreground">LeetBoard</span>
        <span className="text-sm text-muted-foreground">
          Step {currentStep} of 3
        </span>
      </div>
    </header>

    {/* Map container */}
    <main className="flex-1">
      <OnboardingMap currentStep={currentStep} completedSteps={completedSteps}>
        {currentStep === 1 && (
          <VerifyEmailStep onVerified={handleEmailVerified} />
        )}
        {currentStep === 2 && (
          <ProfileInfoStep onComplete={handleProfileComplete} />
        )}
        {currentStep === 3 && (
          <LinkLeetCodeStep
            onComplete={handleLeetCodeComplete}
          />
        )}
      </OnboardingMap>
    </main>
  </div>
);
```

**Step 4: Add OnboardingMap import**

Modify: `frontend/src/pages/Onboarding.tsx:1-7`

Add import:

```tsx
import OnboardingMap from "@/components/onboarding/OnboardingMap";
```

Remove unused import:

```tsx
// DELETE: import StepIndicator from "@/components/onboarding/StepIndicator";
```

**Step 5: Test full integration**

Run: `npm run dev`
- Navigate to `/onboarding`
- Test complete flow:
  1. Fill email, verify → watch line animate, camera pan to step 2
  2. Fill profile form, submit → watch second line animate, navigate to /verify-leetcode
  3. Link LeetCode → navigate to dashboard
- Verify: All existing data saves correctly (check Firestore console)
- Verify: Resume from step 2 works (refresh with verified email)

**Step 6: Commit**

```bash
git add frontend/src/pages/Onboarding.tsx
git commit -m "feat(onboarding): integrate animated map with existing onboarding flow"
```

---

## Task 6: Remove Old StepIndicator Component

**Files:**
- Delete: `frontend/src/components/onboarding/StepIndicator.tsx`

**Step 1: Verify StepIndicator is unused**

Run: `grep -r "StepIndicator" frontend/src --include="*.tsx" --include="*.ts"`

Expected: No matches (we removed import in Task 5)

**Step 2: Delete the file**

```bash
rm frontend/src/components/onboarding/StepIndicator.tsx
```

**Step 3: Commit**

```bash
git add frontend/src/components/onboarding/StepIndicator.tsx
git commit -m "refactor(onboarding): remove old StepIndicator component"
```

---

## Task 7: Add Animation Blocking State

**Files:**
- Modify: `frontend/src/pages/Onboarding.tsx:14-16`
- Modify: `frontend/src/components/onboarding/VerifyEmailStep.tsx:66-76`
- Modify: `frontend/src/components/onboarding/ProfileInfoStep.tsx:51-80`

**Step 1: Add isAnimating state to Onboarding**

Modify: `frontend/src/pages/Onboarding.tsx:16-17`

Add state:

```tsx
const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
const [isAnimating, setIsAnimating] = useState(false);
```

**Step 2: Update handlers to set animation state**

Modify: `frontend/src/pages/Onboarding.tsx:28-45`

Wrap handlers:

```tsx
const handleEmailVerified = (email: string) => {
  setIsAnimating(true);
  setVerifiedEmail(email);
  setCompletedSteps((prev) => new Set([...prev, 1]));
  setTimeout(() => {
    setCurrentStep(2);
    setIsAnimating(false);
  }, 1200); // 500ms line + 700ms camera
};

const handleProfileComplete = () => {
  setIsAnimating(true);
  setCompletedSteps((prev) => new Set([...prev, 2]));
  setTimeout(() => {
    setIsAnimating(false);
    navigate("/verify-leetcode", { replace: true });
  }, 1200);
};
```

**Step 3: Pass isAnimating to step components**

Modify: `frontend/src/pages/Onboarding.tsx:60-75`

Add prop:

```tsx
{currentStep === 1 && (
  <VerifyEmailStep onVerified={handleEmailVerified} disabled={isAnimating} />
)}
{currentStep === 2 && (
  <ProfileInfoStep onComplete={handleProfileComplete} disabled={isAnimating} />
)}
```

**Step 4: Update VerifyEmailStep to accept disabled prop**

Modify: `frontend/src/components/onboarding/VerifyEmailStep.tsx:28-30`

Add to interface:

```tsx
interface VerifyEmailStepProps {
  onVerified: (email: string) => void;
  disabled?: boolean;
}

const VerifyEmailStep = ({ onVerified, disabled = false }: VerifyEmailStepProps) => {
```

Modify button at line 283:

```tsx
<Button
  onClick={handleSendVerificationEmail}
  className="w-full"
  size="lg"
  disabled={emailState === "sending" || !canSendEmail || disabled}
>
```

**Step 5: Update ProfileInfoStep to accept disabled prop**

Modify: `frontend/src/components/onboarding/ProfileInfoStep.tsx:30-32`

Add to interface:

```tsx
interface ProfileInfoStepProps {
  onComplete: () => void;
  disabled?: boolean;
}

const ProfileInfoStep = ({ onComplete, disabled = false }: ProfileInfoStepProps) => {
```

Modify submit button (find existing button around line 100):

```tsx
<Button
  onClick={handleSubmit}
  className="w-full"
  size="lg"
  disabled={!isValid || isSubmitting || disabled}
>
```

**Step 6: Test animation blocking**

Run: `npm run dev`
- Complete step 1
- Try clicking "Next" again during animation
- Verify: Button is disabled during 1.2s animation
- Verify: Can interact again after animation completes

**Step 7: Commit**

```bash
git add frontend/src/pages/Onboarding.tsx frontend/src/components/onboarding/VerifyEmailStep.tsx frontend/src/components/onboarding/ProfileInfoStep.tsx
git commit -m "feat(onboarding): add animation blocking to prevent rapid navigation"
```

---

## Task 8: Verification & Testing

**Files:**
- None (manual testing only)

**Step 1: Verify no Firebase Functions changes**

Run: `git diff origin/main -- firebase-functions/`

Expected: No output (zero changes)

**Step 2: Verify Firestore writes unchanged**

Test onboarding flow and check Firestore console:
- Step 1: Verify `users/{uid}` has `emailVerified: true`, `university`, `universityEmail`
- Step 2: Verify `users/{uid}` has `firstName`, `lastName`, `degreeLevel`, `program`, `graduationYear`
- Step 3: Verify `leaderboards/{username}` created with all fields

Expected: Exact same document structure as before

**Step 3: Verify resume-from-step behavior**

- Start onboarding, complete email verification
- Refresh page
- Verify: User resumes at step 2 (not step 1)
- Verify: Step 1 marked as completed (orange line visible)

**Step 4: Test responsive layouts**

- Desktop (1920px): Verify 600px node spacing, smooth animations
- Tablet (768px): Verify layout switches at breakpoint
- Mobile (375px): Verify 400px node spacing, scaled-down nodes

**Step 5: Run lint and build**

```bash
cd frontend
npm run lint
npm run build
```

Expected: No errors

**Step 6: Test edge cases**

- Navigate to /onboarding when already complete → Should redirect to dashboard
- Go back during onboarding (browser back button) → Animation should reverse
- Verify email, then use different email → Existing behavior preserved

**Step 7: Document test checklist**

Create: `docs/ANIMATED-ONBOARDING-TEST-CHECKLIST.md`

```markdown
# Animated Onboarding Test Checklist

## Functional Tests
- [ ] Email verification saves to Firestore correctly
- [ ] Profile info saves all fields correctly
- [ ] LeetCode linking works (navigates to /verify-leetcode)
- [ ] Onboarding completion navigates to /dashboard
- [ ] Resume from step 2 works after page refresh

## Animation Tests
- [ ] Path line animates from gray to orange (500ms)
- [ ] Camera pans smoothly to next node (700ms)
- [ ] Active node pulses with subtle orange glow
- [ ] Completed nodes have orange gradient
- [ ] Animation blocking prevents double-submit

## Responsive Tests
- [ ] Desktop (>1024px): 600px spacing, full-size nodes
- [ ] Tablet (768-1024px): Proper scaling
- [ ] Mobile (<768px): 400px spacing, 20px nodes

## Edge Cases
- [ ] Already completed → redirects to dashboard
- [ ] Browser back button → maintains state
- [ ] Network error during submit → proper error handling

## Regression Tests
- [ ] Leaderboard still works
- [ ] Dashboard still loads
- [ ] Auth flow unchanged
- [ ] No console errors
```

**Step 8: Final commit**

```bash
git add docs/ANIMATED-ONBOARDING-TEST-CHECKLIST.md
git commit -m "docs: add test checklist for animated onboarding"
```

---

## Success Criteria

**Must Have:**
- [ ] Horizontal map with 3 nodes (Email, Profile, LeetCode)
- [ ] 3D button-style nodes with orange pulse on active
- [ ] SVG path lines that animate from gray to orange
- [ ] Smooth camera pan between nodes (700ms)
- [ ] All existing data saves correctly to Firestore
- [ ] Zero changes to Firebase Functions
- [ ] Responsive mobile layout
- [ ] No lint or build errors

**Animation Timing:**
- Path illumination: 500ms
- Camera pan: 700ms
- Node pulse: 2s infinite loop

**Colors:**
- Inactive path: `hsl(var(--border))` (gray)
- Active path: `hsl(var(--primary))` (orange)
- Active node: Orange gradient with pulse glow
- Completed node: Solid orange gradient

---

## Rollback Plan

If issues arise:

```bash
# Revert all onboarding changes
git revert <commit-range>

# Or restore original Onboarding.tsx
git checkout origin/main -- frontend/src/pages/Onboarding.tsx
git checkout origin/main -- frontend/src/components/onboarding/StepIndicator.tsx
```

Clean revert possible because:
- Zero Firebase Functions changes
- Zero Firestore schema changes
- All changes isolated to presentation layer
