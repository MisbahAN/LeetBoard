import { ShieldCheck, Link, Trophy } from "lucide-react";

const features = [
  {
    icon: ShieldCheck,
    title: "students only",
    description:
      "Verify with your .edu email. No randos. No fake accounts. Just real students competing fairly.",
  },
  {
    icon: Link,
    title: "your data, your control",
    description:
      "Link LeetCode with a temporary code. We sync your progress—nothing more. Remove it anytime.",
  },
  {
    icon: Trophy,
    title: "streaks that matter",
    description:
      "Heatmaps. Leaderboards. Private rooms with your friends. See who's actually putting in the work.",
  },
];

const FeaturesSection = () => {
  return (
    <section id="how-it-works" className="py-24 px-4 bg-background-secondary/30">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            No BS. Just progress.
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            We built this because existing tools don't cut it. Track what matters.
            <br />
            Compare with peers who count.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <div
              key={feature.title}
              className="group relative bg-card/50 backdrop-blur-sm rounded-2xl p-8 border border-border/50 hover:border-primary/30 hover:bg-card/70 transition-all duration-300 hover:-translate-y-1.5"
              style={{
                animationDelay: `${index * 0.1}s`,
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3), 0 0 20px rgba(231, 146, 19, 0.15)'
              }}
            >
              {/* Hover glow effect */}
              <div
                className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none -z-10"
                style={{
                  boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.1), 0 0 40px rgba(231, 146, 19, 0.35), 0 0 60px rgba(231, 146, 19, 0.2)'
                }}
              />

              <div className="flex justify-center mb-6">
                <div className="p-3 rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-colors duration-300">
                  <feature.icon className="w-7 h-7 text-primary" />
                </div>
              </div>
              <h3 className="text-xl font-semibold mb-3 text-center">{feature.title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed text-center">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
