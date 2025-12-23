import { Crown, Lock, Users } from "lucide-react";

const PrivateRoomsSection = () => {
  return (
    <section className="py-20 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">private rooms</h2>
          <p className="text-muted-foreground">
            Create private rooms and compete with friends.
          </p>
        </div>

        {/* Mock room card */}
        <div className="max-w-md mx-auto">
          <div className="bg-card rounded-xl border border-border p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center">
                  <Users className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold flex items-center gap-2">
                    UW Grind Squad
                    <Crown className="w-4 h-4 text-primary" />
                  </h3>
                  <span className="text-xs text-muted-foreground">8 members</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-background-secondary rounded-full text-xs text-muted-foreground">
                <Lock className="w-3 h-3" />
                LB-XXXX
              </div>
            </div>

            {/* Mock member avatars */}
            <div className="flex items-center gap-2 mb-4">
              <div className="flex -space-x-2">
                {[...Array(5)].map((_, i) => (
                  <div
                    key={i}
                    className="w-7 h-7 rounded-full bg-muted border-2 border-card flex items-center justify-center text-xs"
                  >
                    {String.fromCharCode(65 + i)}
                  </div>
                ))}
              </div>
              <span className="text-xs text-muted-foreground">+3 more</span>
            </div>

            {/* Mini leaderboard preview */}
            <div className="bg-background-secondary rounded-lg p-3">
              <div className="text-xs text-muted-foreground mb-2">Room leaderboard</div>
              <div className="space-y-2">
                {[
                  { name: "Alex", solved: 47, streak: 12 },
                  { name: "Sarah", solved: 42, streak: 8 },
                  { name: "Mike", solved: 38, streak: 15 },
                ].map((member, i) => (
                  <div key={member.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground w-4">{i + 1}</span>
                      <span>{member.name}</span>
                    </div>
                    <div className="flex items-center gap-4 text-muted-foreground">
                      <span>{member.solved} solved</span>
                      <span className="text-primary">{member.streak}🔥</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <p className="text-muted-foreground text-sm text-center mt-8">
          Rooms are visible after signing in.
        </p>
      </div>
    </section>
  );
};

export default PrivateRoomsSection;
