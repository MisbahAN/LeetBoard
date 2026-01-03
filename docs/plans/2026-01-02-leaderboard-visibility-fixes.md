# Leaderboard Visibility & Hero Section Fixes Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Remove Profile visibility toggle (keep LeetCode visibility), add real leaderboard data to landing page preview with sorting tabs, ensure proper LeetCode username privacy, and redesign hero section to match main leaderboard styling.

**Architecture:** Frontend-only changes for visibility toggles and UI. Fetch real data from existing `leaderboardCache` Firestore collection (no backend changes needed). Remove `publicProfile` toggle from Settings, Onboarding, and all visibility components. Update PublicLeaderboardSection and HeroSection to fetch and display real leaderboard data with proper privacy controls based on `leetcodeProfilePublic` field.

**Tech Stack:** React 18, TypeScript, Firebase Firestore v10, Tailwind CSS, shadcn/ui components

---

## Task 1: Remove Profile Visibility Toggle from Settings Page

**Files:**
- Modify: `frontend/src/pages/Settings.tsx:366-408`

**Step 1: Remove Profile Visibility toggle section**

In `frontend/src/pages/Settings.tsx`, remove the Profile Visibility toggle (lines 371-408) and keep only the LeetCode Visibility toggle.

Replace lines 366-451:

```tsx
        {/* Privacy Settings Section */}
        <section className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-lg font-semibold mb-6">Privacy Settings</h2>

          <div className="space-y-6">
            {/* LeetCode Visibility Toggle */}
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  {!userProfile?.leetcodeVerified ? (
                    <Lock className="w-4 h-4 text-muted-foreground" />
                  ) : leetcodeProfilePublic ? (
                    <Globe className="w-4 h-4 text-primary" />
                  ) : (
                    <Lock className="w-4 h-4 text-muted-foreground" />
                  )}
                  <Label htmlFor="leetcodePublicToggle" className="text-sm font-medium cursor-pointer">
                    LeetCode visibility
                  </Label>
                </div>
                <p className="text-xs text-muted-foreground">
                  {!userProfile?.leetcodeVerified ? (
                    <>
                      <span className="text-muted-foreground font-medium">Link your LeetCode account first</span>
                    </>
                  ) : leetcodeProfilePublic ? (
                    <>
                      <span className="text-primary font-medium">Public:</span> Your LeetCode username is visible to others
                    </>
                  ) : (
                    <>
                      <span className="text-muted-foreground font-medium">Private:</span> Your LeetCode username is hidden from others
                    </>
                  )}
                </p>
              </div>
              <Switch
                id="leetcodePublicToggle"
                checked={leetcodeProfilePublic}
                onCheckedChange={handleToggleLeetcodePublic}
                disabled={isTogglingLeetcodePublic || !userProfile?.leetcodeVerified}
              />
            </div>
          </div>
        </section>
```

**Step 2: Remove unused state and handlers**

Remove the Profile Visibility state and handler (lines 73-75 and 139-162):

Remove these lines:
```tsx
  const [isPublic, setIsPublic] = useState(userProfile?.publicProfile ?? false);
  const [isTogglingPublic, setIsTogglingPublic] = useState(false);
```

And remove:
```tsx
  const handleTogglePublic = async (checked: boolean) => {
    setIsTogglingPublic(true);
    try {
      const updateSettings = httpsCallable(functions, "updateUserSettings");
      await updateSettings({ publicProfile: checked });
      setIsPublic(checked);

      toast({
        title: checked ? "Profile is now public" : "Profile is now private",
        description: checked
          ? "You will appear on the public leaderboard."
          : "You will not appear on the public leaderboard.",
      });
    } catch (error) {
      console.error("Error updating public profile setting:", error);
      toast({
        title: "Error",
        description: "Failed to update profile visibility. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsTogglingPublic(false);
    }
  };
```

Also remove from useEffect (line 95):
```tsx
      setIsPublic(userProfile.publicProfile ?? false);
```

**Step 3: Test Settings page loads without errors**

Run: `cd frontend && npm run dev`
Expected: Settings page renders with only LeetCode visibility toggle, no console errors

**Step 4: Commit Settings page changes**

```bash
git add frontend/src/pages/Settings.tsx
git commit -m "remove: profile visibility toggle from settings #99"
```

---

## Task 2: Remove Profile Visibility from Onboarding VisibilitySettings Component

**Files:**
- Modify: `frontend/src/components/onboarding/VisibilitySettings.tsx:1-99`

**Step 1: Update component interface**

Replace the entire file with the updated version that only includes LeetCode visibility:

```tsx
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Globe, Lock } from "lucide-react";

interface VisibilitySettingsProps {
  leetcodeProfilePublic: boolean;
  onLeetcodeProfilePublicChange: (value: boolean) => void;
  disabled?: boolean;
}

const VisibilitySettings = ({
  leetcodeProfilePublic,
  onLeetcodeProfilePublicChange,
  disabled = false,
}: VisibilitySettingsProps) => {
  return (
    <div className="space-y-4 p-4 bg-card/50 rounded-lg border border-border">
      <div className="space-y-1 mb-4">
        <h3 className="text-sm font-semibold">Privacy Settings</h3>
        <p className="text-xs text-muted-foreground">
          You can change this anytime in Settings
        </p>
      </div>

      {/* LeetCode Visibility Toggle */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-2">
            {leetcodeProfilePublic ? (
              <Globe className="w-4 h-4 text-primary" />
            ) : (
              <Lock className="w-4 h-4 text-muted-foreground" />
            )}
            <Label htmlFor="leetcodeProfilePublic" className="text-sm font-medium cursor-pointer">
              LeetCode visibility
            </Label>
          </div>
          <p className="text-xs text-muted-foreground">
            {leetcodeProfilePublic ? (
              <>
                <span className="text-primary font-medium">Public:</span> Your LeetCode username is visible to others
              </>
            ) : (
              <>
                <span className="text-muted-foreground font-medium">Private:</span> Your LeetCode username is hidden from others
              </>
            )}
          </p>
        </div>
        <Switch
          id="leetcodeProfilePublic"
          checked={leetcodeProfilePublic}
          onCheckedChange={onLeetcodeProfilePublicChange}
          disabled={disabled}
        />
      </div>
    </div>
  );
};

export default VisibilitySettings;
```

**Step 2: Test component renders without errors**

Expected: Component compiles successfully

**Step 3: Commit VisibilitySettings component changes**

```bash
git add frontend/src/components/onboarding/VisibilitySettings.tsx
git commit -m "remove: profile visibility from onboarding component #99"
```

---

## Task 3: Update ProfileInfoStep to Remove publicProfile

**Files:**
- Modify: `frontend/src/components/onboarding/ProfileInfoStep.tsx:1-end`

**Step 1: Read ProfileInfoStep to understand current implementation**

Run: Read `frontend/src/components/onboarding/ProfileInfoStep.tsx`

**Step 2: Update ProfileInfoStep component**

Remove `publicProfile` state variable and prop from VisibilitySettings. Update the component to only handle `leetcodeProfilePublic`.

Search for:
- `publicProfile` state declaration
- `onPublicProfileChange` handler
- `publicProfile` prop in VisibilitySettings

Remove `publicProfile` from the state and from the Cloud Function call.

Update the `saveProfileInfo` callable function call to only include:
```tsx
await saveProfile({
  firstName,
  lastName,
  degreeLevel,
  program,
  graduationYear: parseInt(graduationYear, 10),
  leetcodeProfilePublic,
});
```

**Step 3: Test ProfileInfoStep compiles**

Expected: No TypeScript errors

**Step 4: Commit ProfileInfoStep changes**

```bash
git add frontend/src/components/onboarding/ProfileInfoStep.tsx
git commit -m "remove: publicProfile from profile info step #99"
```

---

## Task 4: Update PublicLeaderboardSection with Real Data and Sorting

**Files:**
- Modify: `frontend/src/components/landing/PublicLeaderboardSection.tsx:1-133`

**Step 1: Replace PublicLeaderboardSection with real data implementation**

Replace the entire file with:

```tsx
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ExternalLink, Flame, Trophy, TrendingUp, Award } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type SortOption = "currentStreak" | "totalSolved" | "solvedLast30" | "longestStreak";

interface LeaderboardUser {
  rank: number;
  uid: string;
  displayName: string;
  avatar: string | null;
  university: string;
  totalSolved: number;
  solvedLast30: number;
  currentStreak: number;
  longestStreak: number;
  leetcodeUsername: string | null;
}

const SORT_TABS = [
  { value: "currentStreak" as SortOption, label: "Current Streak", icon: Flame },
  { value: "totalSolved" as SortOption, label: "Total Solved", icon: Trophy },
  { value: "solvedLast30" as SortOption, label: "This Month", icon: TrendingUp },
  { value: "longestStreak" as SortOption, label: "Longest Streak", icon: Award },
];

const PublicLeaderboardSection = () => {
  const navigate = useNavigate();
  const [sortBy, setSortBy] = useState<SortOption>("currentStreak");
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      setLoading(true);
      try {
        const cacheDoc = await getDoc(
          doc(db, "leaderboardCache", `public-${sortBy}`)
        );

        if (cacheDoc.exists()) {
          const data = cacheDoc.data();
          const users = data?.users || [];
          // Limit to 10 users for preview
          setLeaderboardData(users.slice(0, 10));
        } else {
          setLeaderboardData([]);
        }
      } catch (err) {
        console.error("Error fetching leaderboard:", err);
        setLeaderboardData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchLeaderboard();
  }, [sortBy]);

  const getMetricValue = (user: LeaderboardUser) => {
    switch (sortBy) {
      case "currentStreak":
        return user.currentStreak;
      case "totalSolved":
        return user.totalSolved;
      case "solvedLast30":
        return user.solvedLast30;
      case "longestStreak":
        return user.longestStreak;
    }
  };

  const getMetricLabel = () => {
    switch (sortBy) {
      case "currentStreak":
        return "Streak";
      case "totalSolved":
        return "Solved";
      case "solvedLast30":
        return "This Month";
      case "longestStreak":
        return "Longest";
    }
  };

  const handleRowClick = (leetcodeUsername: string | null) => {
    if (leetcodeUsername) {
      window.open(`https://leetcode.com/${leetcodeUsername}`, "_blank");
    }
  };

  return (
    <section id="public-leaderboard" className="py-20 px-4 bg-background-secondary">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">
            public leaderboard
          </h2>
          <p className="text-muted-foreground">
            Only students who enabled LeetCode visibility appear here.
          </p>
        </div>

        <Tabs value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)} className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-6">
            {SORT_TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger key={tab.value} value={tab.value} className="gap-2">
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          {SORT_TABS.map((tab) => (
            <TabsContent key={tab.value} value={tab.value}>
              <div className="bg-card rounded-xl border border-border overflow-hidden">
                {/* Header */}
                <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground">
                  <div className="col-span-1">#</div>
                  <div className="col-span-4">User</div>
                  <div className="col-span-3 hidden md:block">University</div>
                  <div className="col-span-4 md:col-span-2 text-right">{getMetricLabel()}</div>
                </div>

                {/* Loading state */}
                {loading && (
                  <div className="px-4 py-12 text-center text-muted-foreground">
                    Loading leaderboard...
                  </div>
                )}

                {/* Empty state */}
                {!loading && leaderboardData.length === 0 && (
                  <div className="px-4 py-12 text-center text-muted-foreground">
                    No users found. Be the first!
                  </div>
                )}

                {/* Rows */}
                {!loading && leaderboardData.map((user) => {
                  const isClickable = user.leetcodeUsername !== null;

                  return (
                    <div
                      key={user.uid}
                      onClick={() => handleRowClick(user.leetcodeUsername)}
                      className={`grid grid-cols-12 gap-4 px-4 py-4 border-b border-border last:border-0 transition-colors ${
                        isClickable ? "cursor-pointer hover:bg-card-hover group" : ""
                      }`}
                    >
                      {/* Rank */}
                      <div className="col-span-1 flex items-center">
                        {user.rank <= 3 ? (
                          <Trophy
                            className={`w-5 h-5 ${
                              user.rank === 1
                                ? "text-primary"
                                : user.rank === 2
                                ? "text-muted-foreground"
                                : "text-medium"
                            }`}
                          />
                        ) : (
                          <span className="text-muted-foreground">{user.rank}</span>
                        )}
                      </div>

                      {/* User */}
                      <div className="col-span-4 flex items-center gap-3 min-w-0">
                        {user.avatar ? (
                          <img
                            src={user.avatar}
                            alt={user.displayName}
                            className="w-8 h-8 rounded-full flex-shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium flex-shrink-0">
                            {user.displayName[0] || "?"}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className={`font-medium truncate ${isClickable ? "group-hover:text-primary" : ""} transition-colors`}>
                            {user.displayName}
                          </p>
                          {user.leetcodeUsername ? (
                            <p className="text-xs text-muted-foreground truncate">
                              @{user.leetcodeUsername}
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground truncate italic">
                              Private profile
                            </p>
                          )}
                        </div>
                        {isClickable && (
                          <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                        )}
                      </div>

                      {/* University */}
                      <div className="col-span-3 hidden md:flex items-center text-sm text-muted-foreground truncate">
                        {user.university}
                      </div>

                      {/* Metric */}
                      <div className={`col-span-4 md:col-span-2 flex items-center justify-end font-medium ${
                        sortBy === "currentStreak" || sortBy === "longestStreak" ? "text-primary" : ""
                      }`}>
                        {sortBy === "currentStreak" && <Flame className="w-4 h-4 mr-1" />}
                        {sortBy === "longestStreak" && <Award className="w-4 h-4 mr-1" />}
                        {getMetricValue(user)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </TabsContent>
          ))}
        </Tabs>

        <p className="text-muted-foreground text-sm text-center mt-6">
          Sign in to view the full leaderboard with filters by university, program, and more.
        </p>
      </div>
    </section>
  );
};

export default PublicLeaderboardSection;
```

**Step 2: Test PublicLeaderboardSection renders with real data**

Run: `cd frontend && npm run dev`
Navigate to: `http://localhost:5173/`
Scroll to: Public Leaderboard section
Expected:
- 4 tabs visible (Current Streak, Total Solved, This Month, Longest Streak)
- Clicking tabs fetches different sorted data
- Shows "Private profile" for users with `leetcodeUsername: null`
- Only clickable if leetcodeUsername exists

**Step 3: Commit PublicLeaderboardSection changes**

```bash
git add frontend/src/components/landing/PublicLeaderboardSection.tsx
git commit -m "feat: add real leaderboard data with sorting tabs #22 #10"
```

---

## Task 5: Update HeroSection to Match Leaderboard Design with Real Data

**Files:**
- Modify: `frontend/src/components/landing/HeroSection.tsx:1-206`

**Step 1: Replace HeroSection with updated design**

Replace the entire file with:

```tsx
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ExternalLink, Flame, Trophy } from "lucide-react";

interface HeroSectionProps {
  isLoggedIn?: boolean;
}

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

const HeroSection = ({ isLoggedIn = false }: HeroSectionProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [topUsers, setTopUsers] = useState<LeaderboardUser[]>([]);

  useEffect(() => {
    const fetchTopUsers = async () => {
      try {
        const cacheDoc = await getDoc(
          doc(db, "leaderboardCache", "public-currentStreak")
        );

        if (cacheDoc.exists()) {
          const data = cacheDoc.data();
          const users = data?.users || [];
          setTopUsers(users.slice(0, 4));
        }
      } catch (err) {
        console.error("Error fetching top users:", err);
      }
    };

    fetchTopUsers();
  }, []);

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

  const handleRowClick = (leetcodeUsername: string | null) => {
    if (leetcodeUsername) {
      window.open(`https://leetcode.com/${leetcodeUsername}`, "_blank");
    }
  };

  return (
    <section className="relative min-h-screen flex items-center px-4 pt-32 pb-20">
      <div className="max-w-7xl mx-auto w-full">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left Column - Content */}
          <div className="max-w-2xl">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight animate-fade-in">
              See where you
              <br />
              <span className="text-primary">really stand.</span>
            </h1>

            <p className="text-lg md:text-xl text-muted-foreground mb-8 leading-relaxed animate-fade-in" style={{ animationDelay: "0.1s" }}>
              See exactly where you stand against every CS student at your university.
              <br />
              <br />
              <span className="text-primary">Live rankings. Real students. Updated live.</span>
            </p>

            <div className="flex flex-col gap-4 animate-fade-in" style={{ animationDelay: "0.2s" }}>
              {isLoggedIn ? (
                <Button
                  variant="cta"
                  size="lg"
                  className="rounded-full gap-3 h-14 text-base font-semibold px-8 w-fit"
                  onClick={handleGoToDashboard}
                >
                  Go to Dashboard
                </Button>
              ) : (
                <Button
                  variant="cta"
                  size="lg"
                  className="rounded-full gap-3 h-14 text-base font-semibold px-8 w-fit"
                  onClick={handleContinueWithGoogle}
                  disabled={loading}
                >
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
                </Button>
              )}

              <p className="text-sm font-medium text-muted-foreground/80 tracking-wide uppercase">
                For verified university students only
              </p>
            </div>
          </div>

          {/* Right Column - Leaderboard Preview */}
          <div className="hidden lg:block relative animate-fade-in" style={{ animationDelay: "0.3s" }}>
            <div className="bg-card rounded-xl border border-border overflow-hidden shadow-2xl">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-background/40">
                <h3 className="text-base font-semibold text-foreground tracking-tight">Live Rankings</h3>
                <span className="flex items-center gap-2 text-xs font-medium text-primary">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                  </span>
                  <span className="tracking-tight">Updated 2m ago</span>
                </span>
              </div>

              {/* Table Header */}
              <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground">
                <div className="col-span-1">#</div>
                <div className="col-span-5">User</div>
                <div className="col-span-3">Solved</div>
                <div className="col-span-3 text-right">Streak</div>
              </div>

              {/* Table Body */}
              <div className="p-4 space-y-2">
                {topUsers.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    Loading leaderboard...
                  </div>
                ) : (
                  topUsers.map((user) => {
                    const isClickable = user.leetcodeUsername !== null;

                    return (
                      <div
                        key={user.uid}
                        onClick={() => handleRowClick(user.leetcodeUsername)}
                        className={`group grid grid-cols-12 gap-4 px-4 py-3.5 rounded-xl bg-background/70 border border-border/40 transition-all duration-200 ${
                          isClickable
                            ? "cursor-pointer hover:border-primary/30 hover:bg-background/90"
                            : ""
                        }`}
                      >
                        {/* Rank */}
                        <div className="col-span-1 flex items-center justify-center">
                          <div
                            className={`flex items-center justify-center w-7 h-7 rounded-lg font-bold text-sm ${
                              user.rank === 1
                                ? "bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/30"
                                : user.rank === 2
                                ? "bg-slate-400/20 text-slate-300 ring-1 ring-slate-400/30"
                                : user.rank === 3
                                ? "bg-orange-600/20 text-orange-400 ring-1 ring-orange-600/30"
                                : "bg-primary/10 text-primary/90"
                            }`}
                          >
                            {user.rank}
                          </div>
                        </div>

                        {/* User */}
                        <div className="col-span-5 flex items-center gap-3 min-w-0">
                          {user.avatar ? (
                            <img
                              src={user.avatar}
                              alt={user.displayName}
                              className="w-8 h-8 rounded-full flex-shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium flex-shrink-0">
                              {user.displayName[0] || "?"}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className={`font-semibold text-[15px] text-foreground tracking-tight truncate ${
                              isClickable ? "group-hover:text-primary" : ""
                            } transition-colors`}>
                              {user.displayName}
                            </p>
                            {user.leetcodeUsername ? (
                              <p className="text-xs text-muted-foreground truncate">
                                @{user.leetcodeUsername}
                              </p>
                            ) : (
                              <p className="text-xs text-muted-foreground truncate italic">
                                Private profile
                              </p>
                            )}
                          </div>
                          {isClickable && (
                            <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                          )}
                        </div>

                        {/* Solved */}
                        <div className="col-span-3 flex items-center">
                          <div className="text-lg font-bold text-foreground tracking-tight">
                            {user.totalSolved}
                          </div>
                        </div>

                        {/* Streak */}
                        <div className="col-span-3 flex items-center justify-end gap-1.5">
                          <Flame className="w-4 h-4 text-primary" />
                          <span className="text-lg font-bold text-primary tracking-tight">
                            {user.currentStreak}
                          </span>
                        </div>

                        {/* Subtle hover glow */}
                        <div className="absolute inset-0 rounded-xl bg-primary/0 group-hover:bg-primary/5 transition-colors pointer-events-none"></div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Glow effect */}
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4/5 h-1/2 -z-10 bg-primary/10 blur-3xl rounded-full"></div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
```

**Step 2: Update hero section height to full viewport**

In `frontend/src/components/landing/HeroSection.tsx`, verify line 73 has:
```tsx
    <section className="relative min-h-screen flex items-center px-4 pt-32 pb-20">
```

**Step 3: Test HeroSection renders with real data**

Run: `cd frontend && npm run dev`
Navigate to: `http://localhost:5173/`
Expected:
- Hero section is full viewport height (100vh)
- Right column shows real top 4 users from leaderboard
- Design matches main leaderboard table structure
- Shows "Private profile" for users without leetcodeUsername
- Only clickable if leetcodeUsername exists
- Scrolling down reveals next section smoothly

**Step 4: Commit HeroSection changes**

```bash
git add frontend/src/components/landing/HeroSection.tsx
git commit -m "feat: redesign hero leaderboard with real data #97 #10"
```

---

## Task 6: Verify How It Works Page References (Optional)

**Files:**
- Check: `frontend/src/pages/HowItWorks.tsx`

**Step 1: Search for publicProfile references**

Run: `grep -r "publicProfile\|profile visibility" frontend/src/pages/HowItWorks.tsx`
Expected: Check if there are any references to profile visibility that need updating

**Step 2: Update any references if found**

If references exist, update them to only mention LeetCode visibility:
- Replace "profile visibility" with "LeetCode visibility"
- Remove mentions of "public leaderboard toggle" if separate from LeetCode toggle

**Step 3: Commit HowItWorks changes if modified**

```bash
git add frontend/src/pages/HowItWorks.tsx
git commit -m "docs: update how it works visibility references #99"
```

---

## Task 7: Manual End-to-End Testing

**Step 1: Test Settings page**

Actions:
1. Navigate to `/settings`
2. Verify only "LeetCode visibility" toggle exists under Privacy Settings
3. Verify no "Profile visibility" toggle
4. Toggle LeetCode visibility on/off
5. Verify toast notifications appear
6. Expected: No errors, smooth toggle experience

**Step 2: Test Onboarding flow**

Actions:
1. Create new test account or clear onboarding state
2. Go through onboarding flow
3. On ProfileInfoStep, verify only "LeetCode visibility" toggle exists
4. Complete onboarding with toggle ON and OFF
5. Expected: Onboarding completes successfully, only leetcodeProfilePublic saved

**Step 3: Test Landing page leaderboard**

Actions:
1. Navigate to `/`
2. Scroll to Public Leaderboard section
3. Verify 4 tabs: Current Streak, Total Solved, This Month, Longest Streak
4. Click each tab and verify data changes
5. Verify "Private profile" appears for users without leetcodeUsername
6. Click on users with leetcodeUsername - verify LeetCode opens
7. Try clicking on "Private profile" users - verify no action
8. Expected: Real data loads, tabs work, privacy respected

**Step 4: Test Hero section**

Actions:
1. Navigate to `/`
2. Verify hero section takes full viewport height
3. Verify right column shows top 4 users from leaderboard
4. Verify design matches main leaderboard table
5. Verify "Private profile" appears for users without leetcodeUsername
6. Click on users with leetcodeUsername - verify LeetCode opens
7. Scroll down to verify next section appears smoothly
8. Expected: Hero displays correctly, data loads, design matches

**Step 5: Test Main Leaderboard page consistency**

Actions:
1. Navigate to `/leaderboard`
2. Verify "Private profile" still appears correctly
3. Verify clickability only works for users with leetcodeUsername
4. Expected: Consistent behavior with landing page

---

## Task 8: Final Commit and Verification

**Step 1: Review all changes**

Run: `git status`
Expected: All modified files committed

**Step 2: Create summary commit if needed**

If any small fixes were made during testing:
```bash
git add -A
git commit -m "fix: minor adjustments from testing #99 #22 #10 #97"
```

**Step 3: Push to branch**

```bash
git push origin misbah
```

**Step 4: Verify deployment**

After Vercel auto-deploys:
1. Visit production URL
2. Test all 4 issues are resolved:
   - ✅ #99: Profile visibility toggle removed
   - ✅ #22: Real leaderboard data with 4 sorting tabs on landing page
   - ✅ #10: LeetCode clickability only when leetcodeProfilePublic is true
   - ✅ #97: Hero section redesigned to match leaderboard, full height, real data

---

## Success Criteria

- ✅ Profile visibility toggle removed from Settings page
- ✅ Profile visibility toggle removed from Onboarding VisibilitySettings
- ✅ PublicLeaderboardSection shows real data from leaderboardCache
- ✅ PublicLeaderboardSection has 4 tabs for sorting (Current Streak, Total Solved, This Month, Longest Streak)
- ✅ PublicLeaderboardSection shows max 10 users
- ✅ Text below leaderboard says "Sign in to view the full leaderboard with filters by university, program, and more."
- ✅ LeetCode username only visible if leetcodeProfilePublic is true
- ✅ "Private profile" shown if leetcodeProfilePublic is false
- ✅ Rows only clickable if leetcodeUsername exists
- ✅ Hero section full viewport height (100vh)
- ✅ Hero section leaderboard design matches main leaderboard
- ✅ Hero section shows real top 4 users from leaderboardCache
- ✅ All changes committed with proper commit messages including issue numbers
- ✅ No TypeScript errors
- ✅ No console errors in browser

---

## Commit Message Format

All commits should be 8-10 words and include issue number:

Examples:
- `remove: profile visibility toggle from settings #99`
- `remove: profile visibility from onboarding component #99`
- `feat: add real leaderboard data with sorting tabs #22 #10`
- `feat: redesign hero leaderboard with real data #97 #10`
