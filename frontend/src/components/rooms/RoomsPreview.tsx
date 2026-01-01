import { Crown, Lock, Users, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, useRef } from "react";

// Mock data for multiple rooms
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
  {
    id: 4,
    name: "Morning Hackers",
    members: 6,
    code: "LB-B4K9",
    avatars: ["U", "V", "W", "X", "Y"],
    leaderboard: [
      { name: "Uma", solved: 41, streak: 9 },
      { name: "Val", solved: 39, streak: 11 },
      { name: "Wade", solved: 36, streak: 7 },
    ],
  },
  {
    id: 5,
    name: "Weekend Warriors",
    members: 10,
    code: "LB-Z5P3",
    avatars: ["C", "D", "E", "F", "G"],
    leaderboard: [
      { name: "Zara", solved: 55, streak: 20 },
      { name: "Zion", solved: 51, streak: 17 },
      { name: "Zeke", solved: 49, streak: 13 },
    ],
  },
];

const RoomsPreview = () => {
  const [startIndex, setStartIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Show 3 cards at a time
  const visibleRooms = mockRooms.slice(startIndex, startIndex + 3);
  const canGoBack = startIndex > 0;
  const canGoForward = startIndex + 3 < mockRooms.length;

  const handlePrevious = () => {
    if (canGoBack) {
      setStartIndex(prev => prev - 1);
    }
  };

  const handleNext = () => {
    if (canGoForward) {
      setStartIndex(prev => prev + 1);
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
      <div className="relative max-w-5xl mx-auto">
        {/* Navigation arrows */}
        {canGoBack && (
          <button
            onClick={handlePrevious}
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-12 z-50 w-10 h-10 rounded-full bg-card/80 backdrop-blur-sm border border-border flex items-center justify-center hover:bg-card transition-colors"
            aria-label="Previous room"
          >
            <ChevronLeft className="w-5 h-5 text-foreground" />
          </button>
        )}
        {canGoForward && (
          <button
            onClick={handleNext}
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-12 z-50 w-10 h-10 rounded-full bg-card/80 backdrop-blur-sm border border-border flex items-center justify-center hover:bg-card transition-colors"
            aria-label="Next room"
          >
            <ChevronRight className="w-5 h-5 text-foreground" />
          </button>
        )}

        {/* Cards container - show exactly 3 */}
        <div
          ref={containerRef}
          className="grid grid-cols-3 gap-6 py-12 px-4"
        >
          {visibleRooms.map((room) => (
            <div
              key={room.id}
              className="transition-all duration-300"
            >
              {/* Full detailed card for all 3 visible rooms */}
              <div className="bg-card/80 backdrop-blur-sm rounded-2xl border border-border/60 p-6 shadow-xl shadow-black/10 hover:shadow-2xl hover:shadow-black/20 transition-shadow">
                {/* Header */}
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center ring-1 ring-primary/20">
                      <Users className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-base flex items-center gap-2">
                        {room.name}
                        <Crown className="w-4 h-4 text-primary" />
                      </h3>
                      <span className="text-xs text-muted-foreground">{room.members} members</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-background/60 rounded-full text-xs text-muted-foreground border border-border/40">
                    <Lock className="w-3 h-3" />
                    {room.code}
                  </div>
                </div>

                {/* Member avatars */}
                <div className="flex items-center gap-2 mb-5">
                  <div className="flex -space-x-2">
                    {room.avatars.map((avatar, i) => (
                      <div
                        key={i}
                        className="w-8 h-8 rounded-full bg-muted border-2 border-card flex items-center justify-center text-xs font-medium"
                      >
                        {avatar}
                      </div>
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">+{room.members - 5} more</span>
                </div>

                {/* Leaderboard preview */}
                <div className="bg-background/40 backdrop-blur-sm rounded-xl p-4 border border-border/30">
                  <div className="text-xs font-medium text-muted-foreground mb-3 uppercase tracking-wide">
                    Room leaderboard
                  </div>
                  <div className="space-y-2.5">
                    {room.leaderboard.map((member, idx) => (
                      <div key={member.name} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-3">
                          <span className="text-muted-foreground w-4 font-medium">{idx + 1}</span>
                          <span className="font-medium">{member.name}</span>
                        </div>
                        <div className="flex items-center gap-4 text-muted-foreground text-xs">
                          <span className="font-medium">{member.solved} solved</span>
                          <span className="text-primary font-semibold flex items-center gap-1">
                            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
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
          ))}
        </div>

        {/* Dot indicators */}
        <div className="flex items-center justify-center gap-2 mt-8">
          {Array.from({ length: mockRooms.length - 2 }, (_, i) => (
            <button
              key={i}
              onClick={() => setStartIndex(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === startIndex
                  ? "w-8 bg-primary"
                  : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/50"
              }`}
              aria-label={`Go to page ${i + 1}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default RoomsPreview;
