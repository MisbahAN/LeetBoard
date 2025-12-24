import { ShieldCheck, Link, Trophy } from "lucide-react";

const features = [
  {
    icon: ShieldCheck,
    title: "verify student access",
    description:
      "Sign in with Google, then verify your university email with a 6-digit code. Only supported universities can join.",
  },
  {
    icon: Link,
    title: "link your LeetCode safely",
    description:
      "To connect your LeetCode, paste a temporary code into your LeetCode 'About Me'. We check it, then you can remove it.",
  },
  {
    icon: Trophy,
    title: "compete and stay consistent",
    description:
      "See streaks, a submission heatmap, recent accepted submissions, and compete in private rooms with friends.",
  },
];

const FeaturesSection = () => {
  return (
    <section id="how-it-works" className="py-20 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="grid md:grid-cols-3 gap-6">
          {features.map((feature, index) => (
            <div
              key={feature.title}
              className="bg-card rounded-xl p-6 border border-border hover-card-effect text-center"
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              <div className="flex justify-center mb-4">
                <feature.icon className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-3">{feature.title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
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
