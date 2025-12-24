# Firebase Google OAuth Authentication Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement Firebase Google OAuth authentication that redirects new users to onboarding and existing users to dashboard.

**Architecture:** Frontend uses Firebase Auth SDK for Google sign-in popup flow. After successful auth, check Firestore `users` collection for existing profile. If found and `onboardingComplete: true`, redirect to dashboard. Otherwise, redirect to onboarding. Auth state persists across sessions via Firebase SDK.

**Tech Stack:** Firebase Authentication (v10), Firebase Firestore (v10), React 18, TypeScript, React Router v6, Vite

---

## Prerequisites

**Verify Firebase is configured:**

- `frontend/src/lib/firebase.ts` exists with Firebase app initialized
- `frontend/src/lib/auth.ts` exists with auth helper functions
- `frontend/.env` has all Firebase config vars (VITE_FIREBASE_API_KEY, etc.)

**Firebase Console Setup (Manual):**

1. Go to Firebase Console > Authentication > Sign-in method
2. Enable Google provider
3. Authorized domains should include `localhost` and `leetboard-self.vercel.app`

---

## Task 1: Create Auth Context Provider

**Files:**

- Create: `frontend/src/contexts/AuthContext.tsx`
- Modify: `frontend/src/App.tsx:20-43`

**Step 1: Create AuthContext with TypeScript types**

Create `frontend/src/contexts/AuthContext.tsx`:

```typescript
import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { User, onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useNavigate } from "react-router-dom";

interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  onboardingComplete: boolean;
  createdAt: Date;
}

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);

      if (firebaseUser) {
        // Fetch user profile from Firestore
        const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));
        if (userDoc.exists()) {
          setUserProfile(userDoc.data() as UserProfile);
        } else {
          setUserProfile(null);
        }
      } else {
        setUserProfile(null);
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleSignOut = async () => {
    const { signOut } = await import("@/lib/auth");
    await signOut();
  };

  return (
    <AuthContext.Provider
      value={{ user, userProfile, loading, signOut: handleSignOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
```

**Step 2: Wrap App with AuthProvider**

Modify `frontend/src/App.tsx`:

```typescript
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import Index from "./pages/Index";
import AuthCallback from "./pages/AuthCallback";
import Dashboard from "./pages/Dashboard";
import Onboarding from "./pages/Onboarding";
import VerifyLeetCode from "./pages/VerifyLeetCode";
import Leaderboard from "./pages/Leaderboard";
import Rooms from "./pages/Rooms";
import RoomDetail from "./pages/RoomDetail";
import Settings from "./pages/Settings";
import HowItWorks from "./pages/HowItWorks";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/verify-leetcode" element={<VerifyLeetCode />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/rooms" element={<Rooms />} />
            <Route path="/rooms/:roomId" element={<RoomDetail />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
```

**Step 3: Test AuthContext mounts without errors**

Run: `cd frontend && npm run dev`
Expected: App loads without errors in browser console

**Step 4: Commit AuthContext**

```bash
git add frontend/src/contexts/AuthContext.tsx frontend/src/App.tsx
git commit -m "feat: add Firebase auth context provider"
```

---

## Task 2: Update Google Sign-In in HeroSection

**Files:**

- Modify: `frontend/src/components/landing/HeroSection.tsx:1-64`

**Step 1: Update HeroSection to use Firebase signInWithGoogle**

Replace entire file `frontend/src/components/landing/HeroSection.tsx`:

```typescript
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";

const HeroSection = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleContinueWithGoogle = async () => {
    setIsSigningIn(true);
    try {
      const user = await signInWithGoogle();
      // Firebase auth state listener will handle redirect in AuthCallback
      navigate("/auth/callback");
    } catch (error: any) {
      console.error("Google sign-in error:", error);
      toast({
        variant: "destructive",
        title: "Sign-in failed",
        description:
          error.message || "Failed to sign in with Google. Please try again.",
      });
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <section className="min-h-screen flex flex-col items-center justify-center px-4 pt-24 pb-16">
      <div className="max-w-3xl mx-auto text-center">
        <h1 className="text-4xl md:text-6xl font-bold mb-6 animate-fade-in">
          built by students
          <br />
          <span className="text-primary">for students</span>
        </h1>

        <p
          className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto animate-fade-in"
          style={{ animationDelay: "0.1s" }}
        >
          LeetBoard tracks LeetCode progress for verified university students,
          with a global leaderboard, streaks, heatmaps, and private rooms.
        </p>

        <div
          className="flex flex-col items-center gap-4 animate-fade-in"
          style={{ animationDelay: "0.2s" }}
        >
          <Button
            variant="cta"
            size="lg"
            className="rounded-full gap-3"
            onClick={handleContinueWithGoogle}
            disabled={isSigningIn}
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
            {isSigningIn ? "Signing in..." : "Continue with Google"}
          </Button>

          <p className="text-sm text-muted-foreground max-w-md">
            Use a personal Google account. You will verify your university email
            after signing in.
          </p>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
```

**Step 2: Test Google sign-in button (manual)**

Run: `cd frontend && npm run dev`
Actions:

1. Open browser to `http://localhost:5173` (Vite dev server)
2. Click "Continue with Google" button
3. Expected: Google OAuth popup appears (if in production mode) or redirects to /auth/callback

**Step 3: Commit HeroSection update**

```bash
git add frontend/src/components/landing/HeroSection.tsx
git commit -m "feat: connect Google sign-in button to Firebase auth"
```

---

## Task 3: Implement Auth Callback Logic

**Files:**

- Modify: `frontend/src/pages/AuthCallback.tsx:1-end`

**Step 1: Create AuthCallback with redirect logic**

Replace entire file `frontend/src/pages/AuthCallback.tsx`:

```typescript
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";

const AuthCallback = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [status, setStatus] = useState("Checking authentication...");

  useEffect(() => {
    const handleAuthRedirect = async () => {
      // Wait for auth state to resolve
      if (loading) return;

      // If no user, redirect to home
      if (!user) {
        setStatus("No user found. Redirecting to home...");
        setTimeout(() => navigate("/"), 1000);
        return;
      }

      setStatus("Checking user profile...");

      try {
        // Check if user profile exists in Firestore
        const userDocRef = doc(db, "users", user.uid);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
          const userData = userDoc.data();

          // Check if onboarding is complete
          if (userData.onboardingComplete === true) {
            setStatus("Welcome back! Redirecting to dashboard...");
            setTimeout(() => navigate("/dashboard"), 1000);
          } else {
            setStatus("Setting up your account. Redirecting to onboarding...");
            setTimeout(() => navigate("/onboarding"), 1000);
          }
        } else {
          // New user - create initial profile document
          setStatus("Creating your profile...");
          await setDoc(userDocRef, {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName || "",
            photoURL: user.photoURL || null,
            onboardingComplete: false,
            createdAt: Timestamp.now(),
          });

          setStatus("Redirecting to onboarding...");
          setTimeout(() => navigate("/onboarding"), 1000);
        }
      } catch (error) {
        console.error("Error in auth callback:", error);
        setStatus("Error loading profile. Redirecting to home...");
        setTimeout(() => navigate("/"), 2000);
      }
    };

    handleAuthRedirect();
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
        <p className="text-lg text-muted-foreground">{status}</p>
      </div>
    </div>
  );
};

export default AuthCallback;
```

**Step 2: Test AuthCallback redirect logic (manual)**

Run: `cd frontend && npm run dev`
Actions:

1. Sign in with Google from homepage
2. After auth, observe redirect flow
3. New user: Should see "Creating your profile..." → redirect to /onboarding
4. Existing user: Should check `onboardingComplete` field
   - If true → redirect to /dashboard
   - If false → redirect to /onboarding

Expected: Proper redirects based on user state

**Step 3: Commit AuthCallback**

```bash
git add frontend/src/pages/AuthCallback.tsx
git commit -m "feat: implement auth callback with profile check and routing"
```

---

## Task 4: Update Index Page to Show Auth Status

**Files:**

- Modify: `frontend/src/pages/Index.tsx:1-42`

**Step 1: Add auth-aware navbar to Index page**

Replace `frontend/src/pages/Index.tsx`:

```typescript
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import AppNavbar from "@/components/layout/AppNavbar";
import HeroSection from "@/components/landing/HeroSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import UniversitiesSection from "@/components/landing/UniversitiesSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import PublicLeaderboardSection from "@/components/landing/PublicLeaderboardSection";
import PrivateRoomsSection from "@/components/landing/PrivateRoomsSection";
import Footer from "@/components/landing/Footer";

const Index = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, userProfile, loading } = useAuth();

  useEffect(() => {
    // If user is logged in and has completed onboarding, redirect to dashboard
    if (!loading && user && userProfile?.onboardingComplete) {
      navigate("/dashboard");
    }
  }, [user, userProfile, loading, navigate]);

  useEffect(() => {
    // Handle scroll to section from navigation
    if (location.state?.scrollTo) {
      const element = document.getElementById(location.state.scrollTo);
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: "smooth" });
        }, 100);
      }
    }
  }, [location.state]);

  // Show loading state while checking auth
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppNavbar isLoggedIn={!!user} />
      <HeroSection />
      <FeaturesSection />
      <UniversitiesSection />
      <HowItWorksSection />
      <PublicLeaderboardSection />
      <PrivateRoomsSection />
      <Footer />
    </div>
  );
};

export default Index;
```

**Step 2: Test Index auto-redirect (manual)**

Run: `cd frontend && npm run dev`
Actions:

1. Sign in with Google
2. Complete onboarding (set `onboardingComplete: true` in Firestore manually if needed)
3. Navigate to `/`
4. Expected: Automatic redirect to `/dashboard`

**Step 3: Commit Index update**

```bash
git add frontend/src/pages/Index.tsx
git commit -m "feat: auto-redirect logged-in users from landing page"
```

---

## Task 5: Create Protected Route Component

**Files:**

- Create: `frontend/src/components/auth/ProtectedRoute.tsx`
- Modify: `frontend/src/App.tsx:20-43`

**Step 1: Create ProtectedRoute component**

Create `frontend/src/components/auth/ProtectedRoute.tsx`:

```typescript
import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface ProtectedRouteProps {
  children: ReactNode;
  requireOnboarding?: boolean;
}

export function ProtectedRoute({
  children,
  requireOnboarding = true,
}: ProtectedRouteProps) {
  const { user, userProfile, loading } = useAuth();

  // Show loading spinner while checking auth
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // If no user, redirect to home
  if (!user) {
    return <Navigate to="/" replace />;
  }

  // If onboarding is required and not complete, redirect to onboarding
  if (requireOnboarding && !userProfile?.onboardingComplete) {
    return <Navigate to="/onboarding" replace />;
  }

  // User is authenticated and has proper permissions
  return <>{children}</>;
}
```

**Step 2: Wrap protected routes in App.tsx**

Modify `frontend/src/App.tsx`:

```typescript
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import Index from "./pages/Index";
import AuthCallback from "./pages/AuthCallback";
import Dashboard from "./pages/Dashboard";
import Onboarding from "./pages/Onboarding";
import VerifyLeetCode from "./pages/VerifyLeetCode";
import Leaderboard from "./pages/Leaderboard";
import Rooms from "./pages/Rooms";
import RoomDetail from "./pages/RoomDetail";
import Settings from "./pages/Settings";
import HowItWorks from "./pages/HowItWorks";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/leaderboard" element={<Leaderboard />} />

            {/* Onboarding - requires auth but NOT onboarding complete */}
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute requireOnboarding={false}>
                  <Onboarding />
                </ProtectedRoute>
              }
            />

            {/* Protected routes - require auth AND onboarding complete */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/verify-leetcode"
              element={
                <ProtectedRoute>
                  <VerifyLeetCode />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rooms"
              element={
                <ProtectedRoute>
                  <Rooms />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rooms/:roomId"
              element={
                <ProtectedRoute>
                  <RoomDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <Settings />
                </ProtectedRoute>
              }
            />

            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
```

**Step 3: Test protected routes (manual)**

Run: `cd frontend && npm run dev`
Actions:

1. Sign out (clear browser localStorage/cookies if needed)
2. Try navigating to `/dashboard` directly
3. Expected: Redirect to `/`
4. Sign in, but don't complete onboarding
5. Try navigating to `/dashboard`
6. Expected: Redirect to `/onboarding`

**Step 4: Commit ProtectedRoute**

```bash
git add frontend/src/components/auth/ProtectedRoute.tsx frontend/src/App.tsx
git commit -m "feat: add protected route wrapper for auth gates"
```

---

## Task 6: Add Sign Out Functionality

**Files:**

- Modify: `frontend/src/components/layout/AppNavbar.tsx` (check existing implementation)

**Step 1: Verify AppNavbar has sign-out button**

Read `frontend/src/components/layout/AppNavbar.tsx` to check current implementation.

If missing sign-out functionality, add it using `useAuth()` hook:

```typescript
import { useAuth } from "@/contexts/AuthContext";

// In component:
const { user, signOut } = useAuth();

const handleSignOut = async () => {
  await signOut();
  navigate("/");
};
```

**Step 2: Test sign-out (manual)**

Run: `cd frontend && npm run dev`
Actions:

1. Sign in with Google
2. Click sign-out button in navbar
3. Expected: Redirected to `/`, auth state cleared

**Step 3: Commit if changes made**

```bash
git add frontend/src/components/layout/AppNavbar.tsx
git commit -m "feat: add sign-out functionality to navbar"
```

---

## Task 7: Update Firestore Security Rules

**Files:**

- Modify: `firebase-functions/firestore.rules` (add auth rules)

**Step 1: Add security rules for users collection**

Check `firebase-functions/firestore.rules` and ensure it includes:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users collection - users can read/write their own document
    match /users/{userId} {
      allow read: if request.auth != null && request.auth.uid == userId;
      allow create: if request.auth != null && request.auth.uid == userId;
      allow update: if request.auth != null && request.auth.uid == userId;
      allow delete: if false; // Never allow deletion via client
    }

    // Default deny all other collections
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

**Step 2: Deploy security rules**

Run: `cd firebase-functions && firebase deploy --only firestore:rules`
Expected: Rules deployed successfully

**Step 3: Commit security rules**

```bash
git add firebase-functions/firestore.rules
git commit -m "feat: add Firestore security rules for users collection"
```

---

## Task 8: End-to-End Manual Testing

**Step 1: Test new user flow**

Actions:

1. Clear browser data (localStorage, cookies)
2. Go to `/`
3. Click "Continue with Google"
4. Sign in with Google account
5. Expected flow:
   - Google OAuth popup appears
   - After consent, redirect to `/auth/callback`
   - See "Creating your profile..."
   - Redirect to `/onboarding`
   - Firestore `users/{uid}` document created with `onboardingComplete: false`

**Step 2: Test existing user flow (incomplete onboarding)**

Actions:

1. Sign out
2. Sign in again with same account
3. Expected flow:
   - Redirect to `/auth/callback`
   - See "Setting up your account. Redirecting to onboarding..."
   - Redirect to `/onboarding`

**Step 3: Test existing user flow (complete onboarding)**

Actions:

1. In Firebase Console, set `users/{uid}/onboardingComplete = true`
2. Sign out and sign in again
3. Expected flow:
   - Redirect to `/auth/callback`
   - See "Welcome back! Redirecting to dashboard..."
   - Redirect to `/dashboard`

**Step 4: Test protected route access**

Actions:

1. Sign out
2. Try accessing `/dashboard` directly
3. Expected: Redirect to `/`
4. Sign in but keep `onboardingComplete: false`
5. Try accessing `/dashboard` directly
6. Expected: Redirect to `/onboarding`

**Step 5: Document test results**

Create a quick test report noting any issues found.

---

## Task 9: Final Commit and Push

**Step 1: Review all changes**

Run: `git status`
Expected: All files staged and committed

**Step 2: Push to remote**

Run: `git push origin misbah`
Expected: All commits pushed successfully

**Step 3: Verify Vercel deployment**

After push, Vercel should auto-deploy. Check deployment at `leetboard-self.vercel.app`.

---

## Troubleshooting

**Issue: "Firebase: Error (auth/popup-blocked)"**

- Solution: Allow popups for localhost in browser settings
- Alternative: Use `signInWithRedirect` instead of `signInWithPopup` in auth.ts

**Issue: "Firebase: Error (auth/unauthorized-domain)"**

- Solution: Add domain to Firebase Console > Authentication > Settings > Authorized domains

**Issue: Infinite redirect loops**

- Solution: Check AuthContext loading state is handled properly
- Verify AuthCallback doesn't trigger auth state listener recursively

**Issue: User document not created**

- Solution: Check Firestore security rules allow `create` operation
- Verify Firebase project ID matches in .env

---

## Success Criteria

- [ ] User can sign in with Google from landing page
- [ ] New users are redirected to `/onboarding` after sign-in
- [ ] Existing users with complete onboarding are redirected to `/dashboard`
- [ ] Protected routes are inaccessible without auth
- [ ] Sign-out functionality works correctly
- [ ] Firestore `users` collection is populated on first sign-in
- [ ] Auth state persists across page refreshes
- [ ] No console errors during auth flow

---

## Next Steps

After this implementation is complete:

1. **Issue #15:** Implement onboarding redirect logic (already partially done)
2. **Issue #18:** Implement university email verification via OTP
3. **Issue #19:** Add university email domain string matching
4. **Issue #21:** Store onboarding completion state in Firestore (already done)
