import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, ExternalLink, Loader2, AlertTriangle, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import AppLayout from "@/components/layout/AppLayout";
import { functions, auth } from "@/lib/firebase";
import { httpsCallable } from "firebase/functions";
import { useAuth } from "@/contexts/AuthContext";
import { FirebaseError } from "firebase/app";

const DEGREE_LEVELS = [
  { value: "bachelors", label: "Bachelor's" },
  { value: "masters", label: "Master's" },
  { value: "phd", label: "PhD" },
  { value: "other", label: "Other" },
];

const currentYear = new Date().getFullYear();
const GRADUATION_YEARS = Array.from({ length: 8 }, (_, i) => currentYear + i);

// Mock user data - would come from Firestore users collection
const mockUserData = {
  firstName: "Alex",
  lastName: "Chen",
  degreeLevel: "bachelors",
  program: "Computer Science",
  graduationYear: "2025",
  universityEmail: "a3chen@uwaterloo.ca",
  isPublic: true,
  leetcodeUsername: "alexchen",
  leetcodeVerified: true,
  displayName: "Alex Chen",
  leetcodeAvatar: null,
  googleAvatar: null,
  leetcodeProfilePublic: true,
};

const Settings = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, userProfile } = useAuth();

  // Profile form state - use real data from Firestore or fallback to mock
  const [firstName, setFirstName] = useState(userProfile?.firstName || mockUserData.firstName);
  const [lastName, setLastName] = useState(userProfile?.lastName || mockUserData.lastName);
  const [degreeLevel, setDegreeLevel] = useState(userProfile?.degreeLevel || mockUserData.degreeLevel);
  const [program, setProgram] = useState(userProfile?.program || mockUserData.program);
  const [graduationYear, setGraduationYear] = useState(userProfile?.graduationYear?.toString() || mockUserData.graduationYear);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // LeetCode visibility toggle - use real data from Firestore
  const [leetcodeProfilePublic, setLeetcodeProfilePublic] = useState(
    userProfile?.leetcodeProfilePublic ?? false
  );
  const [isTogglingLeetcodePublic, setIsTogglingLeetcodePublic] = useState(false);

  // LeetCode state

  // Delete account state
  const [isDeleting, setIsDeleting] = useState(false);

  // Update state when userProfile loads from Firestore
  useEffect(() => {
    if (userProfile) {
      setFirstName(userProfile.firstName || mockUserData.firstName);
      setLastName(userProfile.lastName || mockUserData.lastName);
      setDegreeLevel(userProfile.degreeLevel || mockUserData.degreeLevel);
      setProgram(userProfile.program || mockUserData.program);
      setGraduationYear(userProfile.graduationYear?.toString() || mockUserData.graduationYear);
      setLeetcodeProfilePublic(userProfile.leetcodeProfilePublic ?? false);
    }
  }, [userProfile]);

  const hasProfileChanges =
    firstName !== (userProfile?.firstName || "") ||
    lastName !== (userProfile?.lastName || "") ||
    degreeLevel !== (userProfile?.degreeLevel || "") ||
    program !== (userProfile?.program || "") ||
    graduationYear !== (userProfile?.graduationYear?.toString() || "");

  const handleSaveProfile = async () => {
    if (!userProfile) return;

    setIsSavingProfile(true);
    try {
      const updateProfile = httpsCallable(functions, "updateProfileInfo");
      await updateProfile({
        firstName,
        lastName,
        degreeLevel,
        program,
        graduationYear: parseInt(graduationYear, 10),
      });

      toast({
        title: "Profile saved",
        description: "Your profile has been updated.",
      });
    } catch (err: unknown) {
      console.error("Error saving profile:", err);
      const error = err instanceof FirebaseError ? err : undefined;

      toast({
        title: "Error",
        description: error?.message || "Failed to save profile. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleToggleLeetcodePublic = async (checked: boolean) => {
    setIsTogglingLeetcodePublic(true);
    try {
      const updateSettings = httpsCallable(functions, "updateUserSettings");
      await updateSettings({ leetcodeProfilePublic: checked });
      setLeetcodeProfilePublic(checked);

      toast({
        title: checked ? "LeetCode profile is now public" : "LeetCode profile is now private",
        description: checked
          ? "Your LeetCode profile is visible to other users."
          : "Your LeetCode profile is hidden from other users.",
      });
    } catch (error) {
      console.error("Error updating LeetCode visibility setting:", error);
      toast({
        title: "Error",
        description: "Failed to update LeetCode visibility. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsTogglingLeetcodePublic(false);
    }
  };


  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      const deleteAccount = httpsCallable(functions, "deleteAccount");
      await deleteAccount();

      // Show success message
      toast({
        title: "Account deleted",
        description: "Your account and all data have been permanently deleted.",
      });

      // Sign out and redirect to landing page
      await auth.signOut();
      navigate("/");
    } catch (err: unknown) {
      console.error("Error deleting account:", err);
      const error = err instanceof FirebaseError ? err : undefined;

      toast({
        title: "Error",
        description: error?.message || "Failed to delete account. Please try again.",
        variant: "destructive",
      });
      setIsDeleting(false);
    }
  };

  return (
    <AppLayout
      isLoggedIn={!!user}
      user={userProfile ? {
        displayName: userProfile.displayName,
        firstName: userProfile.firstName || '',
        lastName: userProfile.lastName || '',
        leetcodeAvatar: userProfile.leetcodeAvatar ?? null,
        googleAvatar: userProfile.photoURL ?? null,
      } : undefined}
    >
      {/* Header */}
      <div className="max-w-4xl mx-auto px-12 pt-8 pb-12">
        <h1 className="text-4xl font-bold mb-2">Settings</h1>
        <p className="text-lg text-muted-foreground">
          Manage your profile and preferences
        </p>
      </div>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 pb-16 space-y-6">
        {/* Profile Section */}
        <section
          className="group relative bg-card/50 backdrop-blur-sm rounded-2xl p-8 border border-border/50 hover:border-primary/30 transition-all duration-300"
          style={{
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3), 0 0 20px rgba(231, 146, 19, 0.1)'
          }}
        >
          {/* Hover glow effect */}
          <div
            className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none -z-10"
            style={{
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.05), 0 0 30px rgba(231, 146, 19, 0.2)'
            }}
          />
          <div className="space-y-1 mb-6">
            <h2 className="text-2xl font-bold">Profile</h2>
            <p className="text-sm text-muted-foreground">
              Update your personal information
            </p>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First name</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="bg-background"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last name</Label>
                <Input
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="bg-background"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="degreeLevel">Degree level</Label>
              <Select value={degreeLevel} onValueChange={setDegreeLevel}>
                <SelectTrigger id="degreeLevel" className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border z-50">
                  {DEGREE_LEVELS.map((degree) => (
                    <SelectItem key={degree.value} value={degree.value}>
                      {degree.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="program">Program</Label>
              <Input
                id="program"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className="bg-background"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="graduationYear">Graduation year</Label>
              <Select value={graduationYear} onValueChange={setGraduationYear}>
                <SelectTrigger id="graduationYear" className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border z-50">
                  {GRADUATION_YEARS.map((year) => (
                    <SelectItem key={year} value={year.toString()}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              onClick={handleSaveProfile}
              disabled={isSavingProfile || !hasProfileChanges}
              className="w-full sm:w-auto"
            >
              {isSavingProfile ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save changes"
              )}
            </Button>
          </div>
        </section>

        {/* University Verification Section */}
        <section
          className="group relative bg-card/50 backdrop-blur-sm rounded-2xl p-8 border border-border/50 hover:border-primary/30 transition-all duration-300"
          style={{
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3), 0 0 20px rgba(231, 146, 19, 0.1)'
          }}
        >
          <div
            className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none -z-10"
            style={{
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.05), 0 0 30px rgba(231, 146, 19, 0.2)'
            }}
          />
          <div className="space-y-1 mb-6">
            <h2 className="text-2xl font-bold">University Verification</h2>
            <p className="text-sm text-muted-foreground">
              Your verified university email
            </p>
          </div>

          <div className="space-y-2">
            <Label>Verified email</Label>
            <div className="flex items-center gap-3">
              <div className="flex-1 px-3 py-2 bg-background rounded-lg border border-border text-muted-foreground">
                {userProfile?.universityEmail || "Not verified"}
              </div>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted px-2.5 py-1.5 rounded-full">
                <Lock className="w-3 h-3" />
                locked
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              University email cannot be changed after verification.
            </p>
          </div>
        </section>

        {/* Privacy Settings Section */}
        <section
          className="group relative bg-card/50 backdrop-blur-sm rounded-2xl p-8 border border-border/50 hover:border-primary/30 transition-all duration-300"
          style={{
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3), 0 0 20px rgba(231, 146, 19, 0.1)'
          }}
        >
          <div
            className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none -z-10"
            style={{
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.05), 0 0 30px rgba(231, 146, 19, 0.2)'
            }}
          />
          <h2 className="text-2xl font-bold mb-6">Privacy Settings</h2>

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
                      <span className="text-primary font-medium">Public:</span> Your LeetCode profile is visible to others
                    </>
                  ) : (
                    <>
                      <span className="text-muted-foreground font-medium">Private:</span> Your LeetCode profile is hidden from others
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

        {/* LeetCode Section */}
        <section
          className="group relative bg-card/50 backdrop-blur-sm rounded-2xl p-8 border border-border/50 hover:border-primary/30 transition-all duration-300"
          style={{
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3), 0 0 20px rgba(231, 146, 19, 0.1)'
          }}
        >
          <div
            className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none -z-10"
            style={{
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.05), 0 0 30px rgba(231, 146, 19, 0.2)'
            }}
          />
          <div className="space-y-1 mb-6">
            <h2 className="text-2xl font-bold">LeetCode</h2>
            <p className="text-sm text-muted-foreground">
              Manage your linked LeetCode account
            </p>
          </div>

          {userProfile?.leetcodeVerified ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Linked account</Label>
                <div className="flex items-center gap-3">
                  <a
                    href={`https://leetcode.com/${userProfile?.leetcodeUsername}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 px-3 py-2 bg-background rounded-lg border border-border text-primary hover:underline inline-flex items-center gap-2"
                  >
                    @{userProfile?.leetcodeUsername}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                No LeetCode account linked. Link your account to unlock your dashboard.
              </p>
              <Button onClick={() => navigate("/onboarding")}>
                Link LeetCode
              </Button>
            </div>
          )}
        </section>

        {/* Danger Zone */}
        <section
          className="group relative bg-card/50 backdrop-blur-sm rounded-2xl p-8 border border-destructive/50 hover:border-destructive/70 transition-all duration-300"
          style={{
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3), 0 0 20px rgba(239, 68, 68, 0.1)'
          }}
        >
          <div
            className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none -z-10"
            style={{
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.05), 0 0 30px rgba(239, 68, 68, 0.2)'
            }}
          />
          <div className="space-y-1 mb-6">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-6 h-6 text-destructive" />
              <h2 className="text-2xl font-bold text-destructive">Danger Zone</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Permanently delete your account and all associated data.
            </p>
          </div>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" disabled={isDeleting}>
                {isDeleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  "Delete account"
                )}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-background-secondary border-border">
              <AlertDialogHeader>
                <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently deletes your LeetBoard profile, rooms membership, and cached stats.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDeleteAccount}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete permanently
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>
      </main>
    </AppLayout>
  );
};

export default Settings;
