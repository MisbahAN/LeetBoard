import { Crown, Lock, Users, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, useRef } from "react";

// Mock data for 3 rooms
const mockRooms = [
  {
    id: 1,
    name: "CS Club Grinders",
    members: 12,
    code: "LB-A1C2",
    avatars: ["A", "B", "C", "D", "E"],
    leaderboard: [
      { name: "Alex", solved: 47, streak: 12 },
      { name: "Sarah", solved: 42, streak: 8 },
      { name: "Mike", solved: 38, streak: 15 },
    ],
  },
  {
    id: 2,
    name: "UW Grind Squad",
    members: 8,
    code: "LB-X7Y9",
    avatars: ["J", "K", "L", "M", "N"],
    leaderboard: [
      { name: "Jordan", solved: 52, streak: 18 },
      { name: "Kim", solved: 48, streak: 14 },
      { name: "Lee", solved: 45, streak: 10 },
    ],
  },
  {
    id: 3,
    name: "Late Night Coders",
    members: 15,
    code: "LB-M3N8",
    avatars: ["P", "Q", "R", "S", "T"],
    leaderboard: [
      { name: "Pat", solved: 63, streak: 22 },
      { name: "Quinn", solved: 58, streak: 19 },
      { name: "Riley", solved: 54, streak: 16 },
    ],
  },
];

const RoomsPreview = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Show 1 card at a time
  const currentRoom = mockRooms[currentIndex];
  const canGoBack = currentIndex > 0;
  const canGoForward = currentIndex < mockRooms.length - 1;

  const handlePrevious = () => {
    if (canGoBack) {
      setCurrentIndex(prev => prev - 1);
    }
  };

  const handleNext = () => {
    if (canGoForward) {
      setCurrentIndex(prev => prev + 1);
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="text-center mb-16">
        <div className="inline-flex items-center gap-2 justify-center mb-3">
          <span className="px-3 py-1 text-xs font-semibold uppercase tracking-wide rounded-full bg-primary/10 text-primary">
            Coming Soon
          </span>
          <span className="px-3 py-1 text-xs font-semibold uppercase tracking-wide rounded-full bg-muted text-muted-foreground">
            Preview
          </span>
        </div>
        <h2 className="text-2xl md:text-3xl font-bold mb-3">rooms</h2>
        <p className="text-muted-foreground">
          Private spaces for campus friends and clubs. Compete together as soon as rooms launch.
        </p>
      </div>

      {/* Carousel Container */}
      <div className="relative max-w-2xl mx-auto">
        {/* Navigation arrows */}
        {canGoBack && (
          <button
            onClick={handlePrevious}
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-16 z-50 w-12 h-12 rounded-full bg-card/80 backdrop-blur-sm border border-border flex items-center justify-center hover:bg-card transition-colors hidden sm:flex"
            aria-label="Previous room"
          >
            <ChevronLeft className="w-6 h-6 text-foreground" />
          </button>
        )}
        {canGoForward && (
          <button
            onClick={handleNext}
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-16 z-50 w-12 h-12 rounded-full bg-card/80 backdrop-blur-sm border border-border flex items-center justify-center hover:bg-card transition-colors hidden sm:flex"
            aria-label="Next room"
          >
            <ChevronRight className="w-6 h-6 text-foreground" />
          </button>
        )}

        {/* Card container - show exactly 1 */}
        <div
          ref={containerRef}
          className="py-12 px-4"
        >
          <div className="transition-all duration-300">
            {/* Full detailed card for current room */}
            <div className="bg-card/80 backdrop-blur-sm rounded-2xl border border-border/60 p-8 shadow-xl shadow-black/10 hover:shadow-2xl hover:shadow-black/20 transition-shadow">
              {/* Header */}
              <div className="flex items-center gap-4 mb-6 justify-between sm:justify-start">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center ring-1 ring-primary/20">
                    <Users className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-lg">{currentRoom.name}</h3>
                      <Crown className="w-5 h-5 text-primary flex-shrink-0" />
                    </div>
                    <span className="text-sm text-muted-foreground">{currentRoom.members} members</span>
                  </div>
                </div>
                <div className="inline-flex items-center gap-0.5 px-1 py-0.5 bg-background/60 rounded-lg text-xs sm:text-sm text-muted-foreground border border-border/40 whitespace-nowrap w-fit">
                  <Lock className="w-3 h-3" />
                  {currentRoom.code}
                </div>
              </div>

              {/* Member avatars */}
              <div className="flex items-center gap-3 mb-6">
                <div className="flex -space-x-2">
                  {currentRoom.avatars.map((avatar, i) => (
                    <div
                      key={i}
                      className="w-10 h-10 rounded-full bg-muted border-2 border-card flex items-center justify-center text-sm font-medium"
                    >
                      {avatar}
                    </div>
                  ))}
                </div>
                <span className="text-sm text-muted-foreground">+{currentRoom.members - 5} more</span>
              </div>

              {/* Leaderboard preview */}
              <div className="bg-background/40 backdrop-blur-sm rounded-xl p-5 border border-border/30">
                <div className="text-xs font-medium text-muted-foreground mb-4 uppercase tracking-wide">
                  Room leaderboard
                </div>
                <div className="space-y-3">
                  {currentRoom.leaderboard.map((member, idx) => (
                    <div key={member.name} className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <span className="text-muted-foreground w-5 font-medium text-sm">{idx + 1}</span>
                        <span className="font-medium">{member.name}</span>
                      </div>
                      <div className="flex items-center gap-6 text-muted-foreground text-sm">
                        <span className="font-medium">{member.solved} solved</span>
                        <span className="text-primary font-semibold flex items-center gap-1.5">
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12.5 2C12.5 2 6 8.5 6 13.5C6 17.09 8.91 20 12.5 20C16.09 20 19 17.09 19 13.5C19 8.5 12.5 2 12.5 2ZM12.5 18C10.01 18 8 15.99 8 13.5C8 10.91 10.5 7.43 12.5 4.85C14.5 7.43 17 10.91 17 13.5C17 15.99 14.99 18 12.5 18ZM11.5 14.5C11.5 14.5 9 11.5 9 9.5C9 7.84 10.34 6.5 12 6.5C12.83 6.5 13.5 7.17 13.5 8V14.5H11.5Z" />
                          </svg>
                          {member.streak}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Dot indicators */}
        <div className="flex items-center justify-center gap-2 mt-4">
          {mockRooms.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentIndex(i)}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === currentIndex
                  ? "w-8 bg-primary"
                  : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50"
              }`}
              aria-label={`Go to room ${i + 1}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default RoomsPreview;
