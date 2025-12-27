import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Crown,
  Copy,
  RefreshCw,
  LogOut,
  ArrowLeft,
  UserMinus,
  Flame,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import SubmissionHeatmap from "@/components/dashboard/SubmissionHeatmap";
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
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/contexts/AuthContext";

// Generate mock calendar data
const generateMockCalendar = (): Record<string, number> => {
  const calendar: Record<string, number> = {};
  const today = new Date();
  const currentYear = today.getFullYear();

  for (let i = 0; i < 365; i++) {
    const date = new Date(currentYear, 0, 1);
    date.setDate(date.getDate() + i);
    if (date > today) break;

    const chance = Math.random() > 0.4 ? Math.floor(Math.random() * 6) + 1 : 0;
    if (chance > 0) {
      calendar[date.toISOString().split("T")[0]] = chance;
    }
  }
  return calendar;
};

// Mock room data
const mockRoom = {
  id: "room-1",
  name: "UW Grind Squad",
  description: "Daily LeetCode practice group for Waterloo students",
  inviteCode: "LB-7XK9M2",
  ownerUid: "user-1",
};

// Mock current user
const mockCurrentUser = {
  uid: "user-1", // Change to "user-2" to test non-owner view
};

// Mock room members with stats
const mockMembers = [
  {
    uid: "user-1",
    displayName: "Alex Chen",
    leetcodeUsername: "alexchen",
    avatarUrl: null,
    totalSolved: 347,
    solvedThisMonth: 42,
    currentStreak: 23,
    longestStreak: 67,
    solvedLast7Days: 18,
    calendar: generateMockCalendar(),
  },
  {
    uid: "user-2",
    displayName: "Sarah Kim",
    leetcodeUsername: "sarahkim",
    avatarUrl: null,
    totalSolved: 289,
    solvedThisMonth: 35,
    currentStreak: 15,
    longestStreak: 42,
    solvedLast7Days: 12,
    calendar: generateMockCalendar(),
  },
  {
    uid: "user-3",
    displayName: "Michael Zhang",
    leetcodeUsername: "michaelzhang",
    avatarUrl: null,
    totalSolved: 215,
    solvedThisMonth: 28,
    currentStreak: 8,
    longestStreak: 31,
    solvedLast7Days: 9,
    calendar: generateMockCalendar(),
  },
  {
    uid: "user-4",
    displayName: "Emily Wang",
    leetcodeUsername: "emilywang",
    avatarUrl: null,
    totalSolved: 156,
    solvedThisMonth: 19,
    currentStreak: 5,
    longestStreak: 22,
    solvedLast7Days: 6,
    calendar: generateMockCalendar(),
  },
];

const RoomDetail = () => {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [inviteCode, setInviteCode] = useState(mockRoom.inviteCode);

  const room = mockRoom;
  const currentUser = mockCurrentUser;
  const members = mockMembers;
  const isOwner = room.ownerUid === currentUser.uid;
  const currentYear = new Date().getFullYear();

  // Sort members by current streak for leaderboard
  const sortedMembers = [...members].sort(
    (a, b) => b.currentStreak - a.currentStreak
  );

  const handleCopyInviteCode = async () => {
    try {
      await navigator.clipboard.writeText(inviteCode);
      toast({
        title: "Invite code copied",
        description: "Share this code with friends to invite them.",
      });
    } catch {
      toast({
        title: "Failed to copy",
        description: "Please copy the code manually.",
        variant: "destructive",
      });
    }
  };

  const handleRegenerateCode = async () => {
    setIsRegenerating(true);
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // Generate new code
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let newCode = "LB-";
    for (let i = 0; i < 6; i++) {
      newCode += chars[Math.floor(Math.random() * chars.length)];
    }
    setInviteCode(newCode);
    setIsRegenerating(false);

    toast({
      title: "Invite code regenerated",
      description: "The old code no longer works.",
    });
  };

  const handleRemoveMember = async (memberUid: string, memberName: string) => {
    // In real implementation: call Cloud Function to remove member
    toast({
      title: "Member removed",
      description: `${memberName} has been removed from the room.`,
    });
  };

  const handleLeaveRoom = async () => {
    // In real implementation: call Cloud Function to leave room
    toast({
      title: "Left room",
      description: "You have left the room.",
    });
    navigate("/rooms");
  };

  const { user, userProfile } = useAuth();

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
      {/* Room Header */}
      <div className="max-w-4xl mx-auto px-4 py-4">
        {/* Back button and title row */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/rooms")}
              className="mt-0.5"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold">{room.name}</h1>
                {isOwner && (
                  <span className="flex items-center gap-1 text-xs text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                    <Crown className="w-3 h-3" />
                    owner
                  </span>
                )}
              </div>
              {room.description && (
                <p className="text-sm text-muted-foreground mt-1">
                  {room.description}
                </p>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {isOwner ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyInviteCode}
                  className="gap-2"
                >
                  <Copy className="w-4 h-4" />
                  <span className="hidden sm:inline">{inviteCode}</span>
                  <span className="sm:hidden">Copy</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRegenerateCode}
                  disabled={isRegenerating}
                >
                  <RefreshCw
                    className={`w-4 h-4 ${isRegenerating ? "animate-spin" : ""}`}
                  />
                </Button>
              </>
            ) : (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    <LogOut className="w-4 h-4" />
                    Leave room
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="bg-background-secondary border-border">
                  <AlertDialogHeader>
                    <AlertDialogTitle>Leave this room?</AlertDialogTitle>
                    <AlertDialogDescription>
                      You will need the invite code to rejoin.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleLeaveRoom}>
                      Leave
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-6 space-y-8">
        {/* Room Leaderboard */}
        <section>
          <h2 className="text-sm text-muted-foreground mb-4">room leaderboard</h2>
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            {/* Table Header */}
            <div className="grid grid-cols-[48px_1fr_60px_60px_60px_60px] gap-2 px-4 py-3 bg-background-secondary border-b border-border text-xs font-medium text-muted-foreground">
              <div>#</div>
              <div>Member</div>
              <div className="text-right">Total</div>
              <div className="text-right hidden sm:block">Month</div>
              <div className="text-right">
                <Flame className="w-3 h-3 inline" />
              </div>
              <div className="text-right hidden sm:block">Best</div>
            </div>

            {/* Table Body */}
            {sortedMembers.map((member, index) => (
              <div
                key={member.uid}
                className="grid grid-cols-[48px_1fr_60px_60px_60px_60px] gap-2 px-4 py-3 border-b border-border last:border-0 hover:bg-card-hover transition-colors group"
              >
                {/* Rank */}
                <div className="flex items-center text-muted-foreground">
                  {index + 1}
                </div>

                {/* Member */}
                <div className="flex items-center gap-2 min-w-0">
                  {member.avatarUrl ? (
                    <img
                      src={member.avatarUrl}
                      alt={member.displayName}
                      className="w-7 h-7 rounded-full flex-shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs font-medium flex-shrink-0">
                      {member.displayName[0]}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-sm truncate">
                        {member.displayName}
                      </span>
                      {member.uid === room.ownerUid && (
                        <Crown className="w-3 h-3 text-primary flex-shrink-0" />
                      )}
                    </div>
                  </div>
                  
                  {/* Remove member button (owner only, can't remove self) */}
                  {isOwner && member.uid !== currentUser.uid && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="opacity-0 group-hover:opacity-100 transition-opacity h-7 w-7"
                        >
                          <UserMinus className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="bg-background-secondary border-border">
                        <AlertDialogHeader>
                          <AlertDialogTitle>Remove {member.displayName}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            They will need the invite code to rejoin.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleRemoveMember(member.uid, member.displayName)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Remove
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>

                {/* Stats */}
                <div className="flex items-center justify-end text-sm font-medium">
                  {member.totalSolved}
                </div>
                <div className="hidden sm:flex items-center justify-end text-sm text-muted-foreground">
                  {member.solvedThisMonth}
                </div>
                <div className="flex items-center justify-end text-sm text-primary font-medium">
                  {member.currentStreak}
                </div>
                <div className="hidden sm:flex items-center justify-end text-sm text-muted-foreground">
                  {member.longestStreak}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Member Heatmaps */}
        <section>
          <h2 className="text-sm text-muted-foreground mb-4">member activity</h2>
          <div className="space-y-4">
            {members.map((member) => (
              <div key={member.uid} className="space-y-2">
                <div className="flex items-center gap-2 px-1">
                  {member.avatarUrl ? (
                    <img
                      src={member.avatarUrl}
                      alt={member.displayName}
                      className="w-6 h-6 rounded-full"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-xs font-medium">
                      {member.displayName[0]}
                    </div>
                  )}
                  <span className="text-sm font-medium">{member.displayName}</span>
                  {member.uid === room.ownerUid && (
                    <Crown className="w-3 h-3 text-primary" />
                  )}
                </div>
                <SubmissionHeatmap
                  submissionCalendar={member.calendar}
                  year={currentYear}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Recent Activity (Last 7 Days) */}
        <section>
          <h2 className="text-sm text-muted-foreground mb-4">last 7 days</h2>
          <div className="bg-card rounded-xl border border-border divide-y divide-border">
            {sortedMembers
              .sort((a, b) => b.solvedLast7Days - a.solvedLast7Days)
              .map((member) => (
                <div
                  key={member.uid}
                  className="flex items-center justify-between px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    {member.avatarUrl ? (
                      <img
                        src={member.avatarUrl}
                        alt={member.displayName}
                        className="w-8 h-8 rounded-full"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-sm font-medium">
                        {member.displayName[0]}
                      </div>
                    )}
                    <span className="font-medium">{member.displayName}</span>
                  </div>
                  <div className="text-sm">
                    <span className="font-medium text-primary">
                      {member.solvedLast7Days}
                    </span>
                    <span className="text-muted-foreground"> problems solved</span>
                  </div>
                </div>
              ))}
          </div>
        </section>
      </main>
    </AppLayout>
  );
};

export default RoomDetail;
