import { ReactNode, useState, useEffect } from "react";
import MapNode from "./MapNode";
import MapSVG from "./MapSVG";
import { cn } from "@/lib/utils";

interface OnboardingMapProps {
  currentStep: 1 | 2 | 3;
  completedSteps: Set<number>;
  children: ReactNode; // Step content (form)
}

// Responsive node spacing
const NODE_SPACING_DESKTOP = 600;
const NODE_SPACING_MOBILE = 400;
const useNodeSpacing = () => {
  const [spacing, setSpacing] = useState(
    typeof window !== 'undefined' && window.innerWidth < 768
      ? NODE_SPACING_MOBILE
      : NODE_SPACING_DESKTOP
  );

  useEffect(() => {
    const handleResize = () => {
      setSpacing(window.innerWidth < 768 ? NODE_SPACING_MOBILE : NODE_SPACING_DESKTOP);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return spacing;
};

const STEP_LABELS = ["Email", "Profile", "LeetCode"];

const OnboardingMap = ({ currentStep, completedSteps, children }: OnboardingMapProps) => {
  const nodeSpacing = useNodeSpacing();
  const MAP_WIDTH = nodeSpacing * 3;

  // Calculate camera translation to center active node
  const cameraOffset = -(currentStep - 1) * nodeSpacing + (typeof window !== 'undefined' ? window.innerWidth : 1024) / 2 - nodeSpacing / 2;

  return (
    <div className="onboarding-map w-full h-full min-h-screen overflow-x-hidden relative">
      {/* Camera viewport */}
      <div
        className={cn(
          "transition-transform ease-in-out",
          "w-full h-full min-h-screen onboarding-map__camera"
        )}
        style={{
          transform: `translateX(${cameraOffset}px)`,
          transitionDuration: "1200ms",
        }}
      >
        {/* Map container */}
        <div
          className="relative h-full min-h-screen onboarding-map__canvas"
          style={{ width: `${MAP_WIDTH}px` }}
        >
          {/* SVG Path Layer */}
          <MapSVG
            completedSteps={completedSteps}
            containerWidth={MAP_WIDTH}
            nodeSpacing={nodeSpacing}
          />

          {/* Nodes Layer */}
          <div className="absolute top-0 left-0 w-full flex items-start pt-12 z-10">
            {[1, 2, 3].map((step) => (
              <div
                key={step}
                className="flex-shrink-0"
                style={{ width: `${nodeSpacing}px` }}
              >
                <div className="flex justify-center">
                  <MapNode
                    step={step as 1 | 2 | 3}
                    isActive={currentStep === step}
                    isCompleted={completedSteps.has(step)}
                    label={STEP_LABELS[step - 1]}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Content Layer (positioned at active node) */}
          <div className="absolute top-48 left-0 w-full z-20 onboarding-map__content" style={{ maxHeight: 'calc(100vh - 14rem)' }}>
            <div
              className="absolute"
              style={{
                left: `${(currentStep - 1) * nodeSpacing}px`,
                width: `${nodeSpacing}px`,
              }}
            >
              <div className="flex justify-center px-8">
                <div className="w-full max-w-md px-1 py-1">
                  {children}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingMap;
