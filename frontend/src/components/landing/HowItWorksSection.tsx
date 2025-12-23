const steps = [
  {
    number: "1",
    title: "Continue with Google",
    details: ["Sign in using Google OAuth with a personal account."],
  },
  {
    number: "2",
    title: "Verify your university email",
    details: [
      "Enter your university email from a supported university.",
      "We email you a 6-digit OTP. Enter it to confirm you are a student.",
      "University email is locked after verification.",
    ],
  },
  {
    number: "3",
    title: "Optional: link your LeetCode",
    details: [
      "Enter your LeetCode username.",
      "We generate a short verification code.",
      "Paste it into your LeetCode 'About Me', then click Verify.",
    ],
  },
  {
    number: "4",
    title: "See your dashboard",
    details: [
      "After LeetCode is verified, your dashboard shows solved counts, streaks, heatmap, recent submissions, and badges.",
    ],
  },
  {
    number: "5",
    title: "Leaderboards and rooms",
    details: [
      "Leaderboards refresh hourly for active users.",
      "You can manually refresh your own dashboard with a cooldown.",
      "Create private rooms and compete with friends.",
    ],
  },
];

const HowItWorksSection = () => {
  return (
    <section id="how-it-works" className="py-20 px-4">
      <div className="max-w-3xl mx-auto">
        <h2 className="text-2xl md:text-3xl font-bold mb-12 text-center">
          how it works
        </h2>
        
        <div className="relative">
          {/* Vertical line */}
          <div className="absolute left-6 top-0 bottom-0 w-px bg-border hidden md:block" />
          
          <div className="space-y-8">
            {steps.map((step, index) => (
              <div key={step.number} className="relative flex gap-6">
                {/* Step number */}
                <div className="flex-shrink-0 w-12 h-12 rounded-full bg-secondary border border-primary/30 flex items-center justify-center z-10">
                  <span className="text-primary font-bold">{step.number}</span>
                </div>
                
                {/* Content */}
                <div className="flex-1 pb-8">
                  <h3 className="text-lg font-semibold mb-3">{step.title}</h3>
                  <ul className="space-y-2">
                    {step.details.map((detail, i) => (
                      <li
                        key={i}
                        className="text-muted-foreground text-sm flex gap-2"
                      >
                        <span className="text-primary leading-relaxed">•</span>
                        <span className="leading-relaxed">{detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorksSection;
