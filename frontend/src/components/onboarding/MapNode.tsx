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
          // Completed state - filled with orange
          isCompleted && !isActive && [
            "bg-[hsl(var(--primary))]",
            "border-2 border-[hsl(var(--primary))]",
            "shadow-[0_6px_0_0_hsl(var(--primary)/0.3),0_0_20px_hsl(var(--primary)/0.4)]",
          ],
          // Active state - outline glow only (not filled until completed)
          isActive && !isCompleted && [
            "bg-gradient-to-b from-[hsl(var(--card))] to-[hsl(var(--muted))]",
            "border-2 border-[hsl(var(--primary))]",
            "shadow-[0_6px_0_0_hsl(var(--primary)/0.4),0_0_24px_hsl(var(--primary)/0.5)]",
          ],
          // Active AND completed - filled with orange and strong glow
          isActive && isCompleted && [
            "bg-[hsl(var(--primary))]",
            "border-2 border-[hsl(var(--primary))]",
            "shadow-[0_6px_0_0_hsl(var(--primary)/0.4),0_0_24px_hsl(var(--primary)/0.5)]",
          ]
        )}
      >
        <Icon
          className={cn(
            "w-10 h-10",
            // White icon when completed (filled), orange when active, gray when inactive
            isCompleted
              ? "text-primary-foreground"
              : isActive
              ? "text-primary"
              : "text-muted-foreground"
          )}
        />
      </button>

      {/* Label */}
      <span
        className={cn(
          "text-sm font-medium",
          // Highlight label for active or completed steps
          isActive || isCompleted ? "text-foreground" : "text-muted-foreground"
        )}
      >
        {label}
      </span>
    </div>
  );
};

export default MapNode;
