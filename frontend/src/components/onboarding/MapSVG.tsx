import { cn } from "@/lib/utils";

interface MapSVGProps {
  completedSteps: Set<number>;
  containerWidth: number; // Total map width
  nodeSpacing: number; // Distance between nodes
}

const MapSVG = ({ completedSteps, containerWidth, nodeSpacing }: MapSVGProps) => {
  // Calculate line positions (centered vertically, connect node centers)
  const startX = nodeSpacing / 2; // First node center
  const line1EndX = startX + nodeSpacing; // Second node center
  const line2EndX = line1EndX + nodeSpacing; // Third node center
  const y = 48; // Vertical center (half of node height 96px)

  return (
    <svg
      className="absolute top-12 left-0 pointer-events-none"
      width={containerWidth}
      height="96"
      style={{ zIndex: 5 }}
    >
      {/* Line 1: Email → Profile */}
      <g>
        {/* Background line (always gray) */}
        <line
          x1={startX}
          y1={y}
          x2={line1EndX}
          y2={y}
          stroke="hsl(var(--border))"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Animated overlay (orange when step 1 completed) */}
        <line
          x1={startX}
          y1={y}
          x2={line1EndX}
          y2={y}
          stroke="hsl(var(--primary))"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={nodeSpacing}
          strokeDashoffset={completedSteps.has(1) ? 0 : nodeSpacing}
          className={cn(
            "transition-all duration-700 ease-out",
            completedSteps.has(1) && "drop-shadow-[0_0_12px_hsl(var(--primary)/0.7)]"
          )}
          style={{
            filter: completedSteps.has(1) ? 'drop-shadow(0 0 8px hsl(var(--primary) / 0.6))' : 'none'
          }}
        />
      </g>

      {/* Line 2: Profile → LeetCode */}
      <g>
        {/* Background line (always gray) */}
        <line
          x1={line1EndX}
          y1={y}
          x2={line2EndX}
          y2={y}
          stroke="hsl(var(--border))"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Animated overlay (orange when step 2 completed) */}
        <line
          x1={line1EndX}
          y1={y}
          x2={line2EndX}
          y2={y}
          stroke="hsl(var(--primary))"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={nodeSpacing}
          strokeDashoffset={completedSteps.has(2) ? 0 : nodeSpacing}
          className={cn(
            "transition-all duration-700 ease-out",
            completedSteps.has(2) && "drop-shadow-[0_0_12px_hsl(var(--primary)/0.7)]"
          )}
          style={{
            filter: completedSteps.has(2) ? 'drop-shadow(0 0 8px hsl(var(--primary) / 0.6))' : 'none'
          }}
        />
      </g>
    </svg>
  );
};

export default MapSVG;
