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
      <div className="max-w-2xl mx-auto px-4 pt-12 pb-8">
        <h1 className="text-4xl font-bold text-white mb-3">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account and preferences
        </p>
      </div>

      {/* Main Content */}
      <main className="max-w-2xl mx-auto px-4 pb-20 space-y-5">
        {/* Profile Section */}
        <section
          className="relative bg-slate-900/40 rounded-xl p-7 border border-slate-700/50"
          style={{
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(231, 146, 19, 0.05)'
          }}
        >
          <div className="space-y-1 mb-6 pb-5 border-b border-slate-700/40">
            <h2 className="text-lg font-semibold text-white">Profile Information</h2>
            <p className="text-xs text-gray-400">
              Update your personal details
            </p>
          </div>

          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName" className="text-xs font-medium text-gray-300">First name</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white text-sm"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName" className="text-xs font-medium text-gray-300">Last name</Label>
                <Input
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="bg-slate-800 border-slate-700 text-white text-sm"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="degreeLevel" className="text-xs font-medium text-gray-300">Degree level</Label>
              <Select value={degreeLevel} onValueChange={setDegreeLevel}>
                <SelectTrigger id="degreeLevel" className="bg-slate-800 border-slate-700 text-white text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 z-50">
                  {DEGREE_LEVELS.map((degree) => (
                    <SelectItem key={degree.value} value={degree.value}>
                      {degree.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="program" className="text-xs font-medium text-gray-300">Program</Label>
              <Input
                id="program"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className="bg-slate-800 border-slate-700 text-white text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="graduationYear" className="text-xs font-medium text-gray-300">Graduation year</Label>
              <Select value={graduationYear} onValueChange={setGraduationYear}>
                <SelectTrigger id="graduationYear" className="bg-slate-800 border-slate-700 text-white text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 z-50">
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
              className="w-auto mt-2 bg-orange-600 hover:bg-orange-700 text-white"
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
          className="relative bg-slate-900/40 rounded-xl p-7 border border-slate-700/50"
          style={{
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(231, 146, 19, 0.05)'
          }}
        >
          <div className="space-y-1 mb-6 pb-5 border-b border-slate-700/40">
            <h2 className="text-lg font-semibold text-white">University Verification</h2>
            <p className="text-xs text-gray-400">
              Your verified university email
            </p>
          </div>

          <div className="space-y-3">
            <Label className="text-xs font-medium text-gray-300">Verified email</Label>
            <div className="flex items-center gap-3">
              <div className="flex-1 px-4 py-2.5 bg-slate-800 rounded-lg border border-slate-700 text-gray-300 text-sm">
                {userProfile?.universityEmail || "Not verified"}
              </div>
              <span className="flex items-center gap-1.5 text-xs text-gray-400 bg-slate-800 px-3 py-2 rounded-lg border border-slate-700">
                <Lock className="w-3 h-3" />
                locked
              </span>
            </div>
            <p className="text-xs text-gray-400">
              University email cannot be changed after verification.
            </p>
          </div>
        </section>

        {/* Privacy Settings Section */}
        <section
          className="relative bg-slate-900/40 rounded-xl p-7 border border-slate-700/50"
          style={{
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(231, 146, 19, 0.05)'
          }}
        >
          <div className="space-y-1 mb-6 pb-5 border-b border-slate-700/40">
            <h2 className="text-lg font-semibold text-white">Privacy Settings</h2>
          </div>

          <div className="space-y-4">
            {/* LeetCode Visibility Toggle */}
            <div className="flex items-start justify-between gap-4 p-4 bg-slate-800/50 rounded-lg border border-slate-700/40">
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2">
                  {!userProfile?.leetcodeVerified ? (
                    <Lock className="w-4 h-4 text-gray-400" />
                  ) : leetcodeProfilePublic ? (
                    <Globe className="w-4 h-4 text-orange-500" />
                  ) : (
                    <Lock className="w-4 h-4 text-gray-400" />
                  )}
                  <Label htmlFor="leetcodePublicToggle" className="text-sm font-medium cursor-pointer text-white">
                    LeetCode visibility
                  </Label>
                </div>
                <p className="text-xs text-gray-400">
                  {!userProfile?.leetcodeVerified ? (
                    <>
                      <span className="font-medium">Link your LeetCode account first</span>
                    </>
                  ) : leetcodeProfilePublic ? (
                    <>
                      <span className="text-orange-400 font-medium">Public:</span> Your LeetCode profile is visible to others
                    </>
                  ) : (
                    <>
                      <span className="font-medium">Private:</span> Your LeetCode profile is hidden from others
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
          className="relative bg-slate-900/40 rounded-xl p-7 border border-slate-700/50"
          style={{
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(231, 146, 19, 0.05)'
          }}
        >
          <div className="space-y-1 mb-6 pb-5 border-b border-slate-700/40">
            <h2 className="text-lg font-semibold text-white">LeetCode Account</h2>
            <p className="text-xs text-gray-400">
              Manage your linked LeetCode profile
            </p>
          </div>

          {userProfile?.leetcodeVerified ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-medium text-gray-300">Linked account</Label>
                <div className="flex items-center gap-3">
                  <a
                    href={`https://leetcode.com/${userProfile?.leetcodeUsername}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 px-4 py-2.5 bg-slate-800 rounded-lg border border-slate-700 text-orange-500 inline-flex items-center gap-2 text-sm"
                  >
                    @{userProfile?.leetcodeUsername}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-gray-400">
                No LeetCode account linked. Link your account to unlock your dashboard.
              </p>
              <Button onClick={() => navigate("/onboarding")} className="bg-orange-600 hover:bg-orange-700 text-white">
                Link LeetCode
              </Button>
            </div>
          )}
        </section>

        {/* Danger Zone */}
        <section
          className="relative bg-slate-900/40 rounded-xl p-7 border border-red-900/50"
          style={{
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(220, 38, 38, 0.05)'
          }}
        >
          <div className="space-y-1 mb-6 pb-5 border-b border-red-900/30">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-500" />
              <h2 className="text-lg font-semibold text-red-500">Danger Zone</h2>
            </div>
            <p className="text-xs text-gray-400">
              Permanently delete your account and all associated data.
            </p>
          </div>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" disabled={isDeleting} className="bg-red-600 hover:bg-red-700 text-white">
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
            <AlertDialogContent className="bg-slate-900 border-slate-700">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-white">Delete your account?</AlertDialogTitle>
                <AlertDialogDescription className="text-gray-400">
                  This permanently deletes your LeetBoard profile, rooms membership, and cached stats.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="bg-slate-800 border-slate-700 text-gray-300">Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDeleteAccount}
                  className="bg-red-600 text-white hover:bg-red-700"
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
