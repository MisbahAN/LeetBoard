import { cn } from "@/lib/utils";
import { Mail, User, Code } from "lucide-react";

interface MapNodeProps {
  step: 1 | 2 | 3;
  isActive: boolean;
  isCompleted: boolean;
  label: string;
}

const STEP_ICONS = {
  1: Mail,
  2: User,
  3: Code,
} as const;

const MapNode = ({ step, isActive, isCompleted, label }: MapNodeProps) => {
  const Icon = STEP_ICONS[step];

  return (
    <div className="flex flex-col items-center gap-3 relative">
      {/* 3D Button Node */}
      <button
        disabled
        className={cn(
          "w-20 h-20 sm:w-24 sm:h-24 rounded-2xl flex items-center justify-center relative",
          "transition-all duration-300",
          // 3D effect with shadows
          "shadow-[0_6px_0_0_rgba(0,0,0,0.3)]",
          // Base state (inactive, not completed)
          !isActive && !isCompleted && [
            "bg-gradient-to-b from-[hsl(var(--card))] to-[hsl(var(--muted))]",
            "border-2 border-[hsl(var(--border))]",
          ],
          // Completed state
          isCompleted && [
            "bg-gradient-to-b from-[hsl(var(--primary)/0.9)] to-[hsl(var(--primary)/0.7)]",
            "border-2 border-[hsl(var(--primary))]",
            "shadow-[0_6px_0_0_hsl(var(--primary)/0.3)]",
          ],
          // Active state with pulse
          isActive && [
            "bg-gradient-to-b from-[hsl(var(--primary))] to-[hsl(var(--primary)/0.8)]",
            "border-2 border-[hsl(var(--primary))]",
            "shadow-[0_6px_0_0_hsl(var(--primary)/0.4)]",
            "animate-pulse-glow",
          ]
        )}
      >
        <Icon
          className={cn(
            "w-10 h-10",
            isActive || isCompleted ? "text-primary-foreground" : "text-muted-foreground"
          )}
        />
      </button>

      {/* Label */}
      <span
        className={cn(
          "text-sm font-medium",
          isActive || isCompleted ? "text-foreground" : "text-muted-foreground"
        )}
      >
        {label}
      </span>
    </div>
  );
};

export default MapNode;
