import { ExternalLink, Flame, Trophy } from "lucide-react";

// Placeholder data for UI skeleton
const mockLeaderboard = [
  {
    rank: 1,
    displayName: "Alex Chen",
    avatar: null,
    university: "University of Waterloo",
    totalSolved: 847,
    currentStreak: 142,
    leetcodeUrl: "https://leetcode.com/",
  },
  {
    rank: 2,
    displayName: "Sarah Kim",
    avatar: null,
    university: "University of Toronto",
    totalSolved: 723,
    currentStreak: 98,
    leetcodeUrl: "https://leetcode.com/",
  },
  {
    rank: 3,
    displayName: "Michael Zhang",
    avatar: null,
    university: "University of British Columbia",
    totalSolved: 695,
    currentStreak: 87,
    leetcodeUrl: "https://leetcode.com/",
  },
  {
    rank: 4,
    displayName: "Emily Wang",
    avatar: null,
    university: "University of Alberta",
    totalSolved: 612,
    currentStreak: 65,
    leetcodeUrl: "https://leetcode.com/",
  },
  {
    rank: 5,
    displayName: "David Liu",
    avatar: null,
    university: "Simon Fraser University",
    totalSolved: 589,
    currentStreak: 54,
    leetcodeUrl: "https://leetcode.com/",
  },
];

const PublicLeaderboardSection = () => {
  return (
    <section id="public-leaderboard" className="py-20 px-4 bg-background-secondary">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">
            public leaderboard
          </h2>
          <p className="text-muted-foreground">
            Only students who enabled public visibility appear here.
          </p>
        </div>
        
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          {/* Header */}
          <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-background-secondary border-b border-border text-sm font-medium text-muted-foreground">
            <div className="col-span-1">#</div>
            <div className="col-span-4">User</div>
            <div className="col-span-3 hidden md:block">University</div>
            <div className="col-span-2 text-right">Solved</div>
            <div className="col-span-2 text-right">Streak</div>
          </div>
          
          {/* Rows */}
          {mockLeaderboard.map((user) => (
            <a
              key={user.rank}
              href={user.leetcodeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="grid grid-cols-12 gap-4 px-4 py-4 border-b border-border last:border-0 hover-card-effect group cursor-pointer"
            >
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
              
              <div className="col-span-4 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium">
                  {user.displayName[0]}
                </div>
                <span className="font-medium truncate">{user.displayName}</span>
                <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              
              <div className="col-span-3 hidden md:flex items-center text-sm text-muted-foreground truncate">
                {user.university}
              </div>
              
              <div className="col-span-2 flex items-center justify-end font-medium">
                {user.totalSolved}
              </div>
              
              <div className="col-span-2 flex items-center justify-end gap-1.5 text-primary">
                <Flame className="w-4 h-4" />
                <span className="font-medium">{user.currentStreak}</span>
              </div>
            </a>
          ))}
        </div>
        
        <p className="text-muted-foreground text-sm text-center mt-6">
          Sign in to see the full leaderboard and filters.
        </p>
      </div>
    </section>
  );
};

export default PublicLeaderboardSection;
