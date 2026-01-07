import { ReactNode } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface ProtectedRouteProps {
  children: ReactNode;
  requireOnboarding?: boolean;
}

const ProtectedRoute = ({ children, requireOnboarding = true }: ProtectedRouteProps) => {
  const { user, userProfile, loading } = useAuth();
  const [searchParams] = useSearchParams();

  // TESTING BYPASS: Check for ?bypass=true in URL
  const bypassAuth = searchParams.get('bypass') === 'true';
  if (bypassAuth) {
    return <>{children}</>;
  }

  // Show loading state while checking auth
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // If not logged in, redirect to home
  if (!user) {
    return <Navigate to="/" replace />;
  }

  // If onboarding required and not complete, redirect to onboarding
  if (requireOnboarding && !userProfile?.onboardingComplete) {
    return <Navigate to="/onboarding" replace />;
  }

  // All checks passed, render children
  return <>{children}</>;
};

export default ProtectedRoute;
