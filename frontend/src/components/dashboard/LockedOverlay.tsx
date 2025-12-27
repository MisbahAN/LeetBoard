import { Lock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface LockedOverlayProps {
  isVisible: boolean;
  message?: string;
  rounded?: boolean;
}

export const LockedOverlay = ({
  isVisible,
  message = "Link your LeetCode account to unlock",
  rounded = true,
}: LockedOverlayProps) => {
  const navigate = useNavigate();

  if (!isVisible) return null;

  return (
    <div
      className={`absolute inset-0 backdrop-blur-sm bg-background/60 flex items-center justify-center z-10 ${rounded ? "rounded-xl" : ""}`}
      role="status"
      aria-label={message}
    >
      <div className="text-center px-4">
        <Lock className="w-8 h-8 text-primary mx-auto mb-3" />
        <p className="text-sm font-medium text-primary mb-2">
          {message}
        </p>
        <Button
          onClick={() => navigate("/settings")}
          size="sm"
          className="bg-primary text-primary-foreground hover:bg-primary/90"
        >
          Go to Settings
        </Button>
      </div>
    </div>
  );
};
