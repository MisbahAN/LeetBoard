import { ReactNode } from "react";
import AppNavbar from "./AppNavbar";

interface AppLayoutProps {
  children: ReactNode;
  isLoggedIn?: boolean;
  user?: {
    displayName: string;
    firstName: string;
    lastName: string;
    leetcodeAvatar?: string | null;
    googleAvatar?: string | null;
  };
}

const AppLayout = ({ children, isLoggedIn = true, user }: AppLayoutProps) => {
  return (
    <div className="min-h-screen bg-background">
      <AppNavbar isLoggedIn={isLoggedIn} user={user} />
      <main className="pt-24">{children}</main>
    </div>
  );
};

export default AppLayout;
