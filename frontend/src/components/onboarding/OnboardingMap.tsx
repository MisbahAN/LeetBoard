import { ReactNode } from "react";
import MapNode from "./MapNode";
import MapSVG from "./MapSVG";
import { cn } from "@/lib/utils";

interface OnboardingMapProps {
  currentStep: 1 | 2 | 3;
  completedSteps: Set<number>;
  children: ReactNode; // Step content (form)
}

const NODE_SPACING = 600; // px between nodes
const MAP_WIDTH = NODE_SPACING * 3; // Total map width
const STEP_LABELS = ["Email", "Profile", "LeetCode"];

const OnboardingMap = ({ currentStep, completedSteps, children }: OnboardingMapProps) => {
  // Calculate camera translation to center active node
  const cameraOffset = -(currentStep - 1) * NODE_SPACING + (typeof window !== 'undefined' ? window.innerWidth : 1024) / 2 - NODE_SPACING / 2;

  return (
    <div className="w-full h-full overflow-hidden relative">
      {/* Camera viewport */}
      <div
        className={cn(
          "transition-transform duration-700 ease-in-out",
          "w-full h-full"
        )}
        style={{
          transform: `translateX(${cameraOffset}px)`,
        }}
      >
        {/* Map container */}
        <div
          className="relative h-full"
          style={{ width: `${MAP_WIDTH}px` }}
        >
          {/* SVG Path Layer */}
          <MapSVG
            completedSteps={completedSteps}
            containerWidth={MAP_WIDTH}
            nodeSpacing={NODE_SPACING}
          />

          {/* Nodes Layer */}
          <div className="absolute top-0 left-0 w-full flex items-start pt-12">
            {[1, 2, 3].map((step) => (
              <div
                key={step}
                className="flex-shrink-0"
                style={{ width: `${NODE_SPACING}px` }}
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
          <div className="absolute top-48 left-0 w-full">
            <div
              className="absolute"
              style={{
                left: `${(currentStep - 1) * NODE_SPACING}px`,
                width: `${NODE_SPACING}px`,
              }}
            >
              <div className="flex justify-center px-8">
                <div className="w-full max-w-md">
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
