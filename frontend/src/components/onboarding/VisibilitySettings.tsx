import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Globe, Lock } from "lucide-react";

interface VisibilitySettingsProps {
  leetcodeProfilePublic: boolean;
  onLeetcodeProfilePublicChange: (value: boolean) => void;
  disabled?: boolean;
}

const VisibilitySettings = ({
  leetcodeProfilePublic,
  onLeetcodeProfilePublicChange,
  disabled = false,
}: VisibilitySettingsProps) => {
  return (
    <div className="space-y-2.5 p-3 bg-card/50 rounded-lg border border-border">
      <div className="space-y-0.5">
        <h3 className="text-xs font-semibold">Privacy Settings</h3>
        <p className="text-[10px] text-muted-foreground">
          You can change this anytime in Settings
        </p>
      </div>

      {/* LeetCode Visibility Toggle */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5 flex-1">
          <div className="flex items-center gap-2">
            {leetcodeProfilePublic ? (
              <Globe className="w-3.5 h-3.5 text-primary" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-muted-foreground" />
            )}
            <Label htmlFor="leetcodeProfilePublic" className="text-xs font-medium cursor-pointer">
              LeetCode visibility
            </Label>
          </div>
          <p className="text-[10px] text-muted-foreground leading-tight">
            {leetcodeProfilePublic ? (
              <>
                <span className="text-primary font-medium">Public:</span> Username visible to others
              </>
            ) : (
              <>
                <span className="text-muted-foreground font-medium">Private:</span> Username hidden from others
              </>
            )}
          </p>
        </div>
        <Switch
          id="leetcodeProfilePublic"
          checked={leetcodeProfilePublic}
          onCheckedChange={onLeetcodeProfilePublicChange}
          disabled={disabled}
        />
      </div>
    </div>
  );
};

export default VisibilitySettings;
