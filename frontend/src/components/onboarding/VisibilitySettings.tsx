import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Globe, Lock } from "lucide-react";

interface VisibilitySettingsProps {
  publicProfile: boolean;
  onPublicProfileChange: (value: boolean) => void;
  leetcodeProfilePublic: boolean;
  onLeetcodeProfilePublicChange: (value: boolean) => void;
  disabled?: boolean;
}

const VisibilitySettings = ({
  publicProfile,
  onPublicProfileChange,
  leetcodeProfilePublic,
  onLeetcodeProfilePublicChange,
  disabled = false,
}: VisibilitySettingsProps) => {
  return (
    <div className="space-y-4 p-4 bg-card/50 rounded-lg border border-border">
      <div className="space-y-1 mb-4">
        <h3 className="text-sm font-semibold">Privacy Settings</h3>
        <p className="text-xs text-muted-foreground">
          You can change these anytime in Settings
        </p>
      </div>

      {/* Profile Visibility Toggle */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-2">
            {publicProfile ? (
              <Globe className="w-4 h-4 text-primary" />
            ) : (
              <Lock className="w-4 h-4 text-muted-foreground" />
            )}
            <Label htmlFor="publicProfile" className="text-sm font-medium cursor-pointer">
              Profile visibility
            </Label>
          </div>
          <p className="text-xs text-muted-foreground">
            {publicProfile ? (
              <>
                <span className="text-primary font-medium">Public:</span> Your profile appears on the public leaderboard
              </>
            ) : (
              <>
                <span className="text-muted-foreground font-medium">Private:</span> Hidden from public leaderboard
              </>
            )}
          </p>
        </div>
        <Switch
          id="publicProfile"
          checked={publicProfile}
          onCheckedChange={onPublicProfileChange}
          disabled={disabled}
        />
      </div>

      {/* LeetCode Visibility Toggle */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-2">
            {leetcodeProfilePublic ? (
              <Globe className="w-4 h-4 text-primary" />
            ) : (
              <Lock className="w-4 h-4 text-muted-foreground" />
            )}
            <Label htmlFor="leetcodeProfilePublic" className="text-sm font-medium cursor-pointer">
              LeetCode visibility
            </Label>
          </div>
          <p className="text-xs text-muted-foreground">
            {leetcodeProfilePublic ? (
              <>
                <span className="text-primary font-medium">Public:</span> Your LeetCode profile is visible to others
              </>
            ) : (
              <>
                <span className="text-muted-foreground font-medium">Private:</span> Your LeetCode profile is hidden from others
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
