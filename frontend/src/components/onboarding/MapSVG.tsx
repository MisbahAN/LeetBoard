import { cn } from "@/lib/utils";

interface MapSVGProps {
  completedSteps: Set<number>;
  containerWidth: number; // Total map width
  nodeSpacing: number; // Distance between nodes
}

const MapSVG = ({ completedSteps, containerWidth, nodeSpacing }: MapSVGProps) => {
  // Node size is 96px (w-24 h-24), radius is 48px
  const nodeRadius = 48;
  const nodeCenterY = 48; // Vertical center of nodes

  // Calculate line positions to connect node edges, not centers
  const node1CenterX = nodeSpacing / 2; // First node center
  const node2CenterX = node1CenterX + nodeSpacing; // Second node center
  const node3CenterX = node2CenterX + nodeSpacing; // Third node center

  // Line 1: From right edge of Email node to left edge of Profile node
  const line1StartX = node1CenterX + nodeRadius;
  const line1EndX = node2CenterX - nodeRadius;

  // Line 2: From right edge of Profile node to left edge of LeetCode node
  const line2StartX = node2CenterX + nodeRadius;
  const line2EndX = node3CenterX - nodeRadius;

  const y = nodeCenterY; // Vertical center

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
          x1={line1StartX}
          y1={y}
          x2={line1EndX}
          y2={y}
          stroke="hsl(var(--border))"
          strokeWidth="3"
          strokeLinecap="butt"
        />
        {/* Animated overlay (orange when step 1 completed) */}
        <line
          x1={line1StartX}
          y1={y}
          x2={line1EndX}
          y2={y}
          stroke="hsl(var(--primary))"
          strokeWidth="4"
          strokeLinecap="butt"
          strokeDasharray={line1EndX - line1StartX}
          strokeDashoffset={completedSteps.has(1) ? 0 : line1EndX - line1StartX}
          className={cn(
            "transition-all duration-1000 ease-out",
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
          x1={line2StartX}
          y1={y}
          x2={line2EndX}
          y2={y}
          stroke="hsl(var(--border))"
          strokeWidth="3"
          strokeLinecap="butt"
        />
        {/* Animated overlay (orange when step 2 completed) */}
        <line
          x1={line2StartX}
          y1={y}
          x2={line2EndX}
          y2={y}
          stroke="hsl(var(--primary))"
          strokeWidth="4"
          strokeLinecap="butt"
          strokeDasharray={line2EndX - line2StartX}
          strokeDashoffset={completedSteps.has(2) ? 0 : line2EndX - line2StartX}
          className={cn(
            "transition-all duration-1000 ease-out",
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
