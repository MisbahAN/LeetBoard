import { useEffect, useRef, useState } from "react";

interface OnboardingStep {
  step: number;
  title: string;
  description: string;
  image: string;
}

const steps: OnboardingStep[] = [
  {
    step: 1,
    title: "Enter university email",
    description: "Request verification link",
    image: "/onboarding-steps/1.png",
  },
  {
    step: 2,
    title: "Check your inbox",
    description: "Click the verification link",
    image: "/onboarding-steps/2.png",
  },
  {
    step: 3,
    title: "Complete your profile",
    description: "Fill in your details",
    image: "/onboarding-steps/3.png",
  },
  {
    step: 4,
    title: "Link your LeetCode",
    description: "Get your verification code",
    image: "/onboarding-steps/4.png",
  },
  {
    step: 5,
    title: "Verify and start competing",
    description: "Add code to LeetCode profile",
    image: "/onboarding-steps/5.png",
  },
];

const OnboardingScrollStack = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const prevIndexRef = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      if (!sectionRef.current) return;

      const section = sectionRef.current;
      const rect = section.getBoundingClientRect();
      const viewportHeight = window.innerHeight;

      // Calculate scroll position within the section
      // Negative when above viewport, 0 when top hits top of viewport
      const scrollPosition = -rect.top;

      // Total scrollable distance (section height minus one viewport)
      const totalScrollDistance = section.offsetHeight - viewportHeight;

      // Calculate progress (0 to 1)
      let progress = 0;
      if (totalScrollDistance > 0) {
        progress = Math.max(0, Math.min(1, scrollPosition / totalScrollDistance));
      }

      // Each step gets equal portion of scroll distance
      // Add buffer so each step shows longer
      const stepsCount = steps.length;
      const progressPerStep = 1 / stepsCount;

      // Calculate which step based on progress
      let newIndex = 0;
      for (let i = 0; i < stepsCount; i++) {
        // Step i is active from (i/stepsCount) to ((i+1)/stepsCount)
        const stepStart = i * progressPerStep;
        const stepEnd = (i + 1) * progressPerStep;

        if (progress >= stepStart && progress < stepEnd) {
          newIndex = i;
          break;
        }
      }

      // Clamp to last step when at end
      if (progress >= 0.99) {
        newIndex = stepsCount - 1;
      }

      // Only update if index actually changed
      if (newIndex !== prevIndexRef.current) {
        prevIndexRef.current = newIndex;
        setActiveIndex(newIndex);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative bg-background-secondary/30 border-y border-white/5"
      style={{
        // More scroll space = slower transitions
        minHeight: `${steps.length * 85}vh`,
        paddingBottom: "100vh",
      }}
    >
      {/* Sticky Container */}
      <div className="relative" style={{ minHeight: `${(steps.length - 1) * 110}vh` }}>
        <div className="sticky top-0 pt-24">
          {/* Header */}
          <div className="text-center pt-8 pb-8 px-4">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Onboarding steps
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              5 simple steps away from competing with your classmates.
              <br />
              Get verified and start tracking your grind.
            </p>
          </div>

          {/* Cards */}
          <div className="max-w-5xl mx-auto px-4">
            {/* Only show active card */}
            <div className="relative w-full">
              {steps.map((step, index) => {
                const isActive = index === activeIndex;
                if (!isActive) return null;

                return (
                  <div
                    key={step.step}
                    className="w-full animate-in fade-in slide-in-from-bottom-4 duration-500"
                  >
                    {/* Step Badge */}
                    <div className="flex justify-end mb-3">
                      <span className="px-3 py-1.5 text-sm font-medium bg-primary/20 text-primary rounded-full">
                        Step {step.step}
                      </span>
                    </div>

                    {/* Text Content - ABOVE image */}
                    <div className="mb-4 text-center">
                      <h3 className="text-xl md:text-2xl font-semibold mb-2">
                        {step.title}
                      </h3>
                      <p className="text-sm md:text-base text-muted-foreground max-w-xl mx-auto">
                        {step.description}
                      </p>
                    </div>

                    {/* Image - BELOW text */}
                    <div className="bg-background-secondary/30 rounded-2xl overflow-hidden shadow-2xl">
                      <img
                        src={step.image}
                        alt={`${step.title}`}
                        className="w-full h-auto"
                        loading={index === 0 ? "eager" : "lazy"}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Progress Indicator */}
            <div className="flex justify-center gap-2 mt-8">
              {steps.map((_, index) => (
                <div
                  key={index}
                  className="h-2 rounded-full transition-all duration-300"
                  style={{
                    width: index === activeIndex ? "32px" : "8px",
                    backgroundColor:
                      index === activeIndex
                        ? "hsl(var(--primary))"
                        : index < activeIndex
                          ? "hsl(var(--primary) / 0.5)"
                          : "hsl(var(--muted))",
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default OnboardingScrollStack;
