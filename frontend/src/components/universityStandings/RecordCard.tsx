import { useState } from "react";
import { Flame, Trophy, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

interface RecordHolder {
  value: number;
  userId: string;
  displayName: string;
  leetcodeUsername: string | null;
  avatar: string | null;
  isPublic: boolean;
}

interface RecordCardProps {
  title: string;
  recordHolder: RecordHolder;
  universityName: string;
  universityLogo: string;
  icon: "flame" | "trophy";
  valueUnit?: string; // e.g., "days"
}

const RecordCard = ({
  title,
  recordHolder,
  universityName,
  universityLogo,
  icon,
  valueUnit,
}: RecordCardProps) => {
  const [expanded, setExpanded] = useState(false);

  const IconComponent = icon === "flame" ? Flame : Trophy;

  return (
    <div className="bg-card rounded-xl border border-border p-6 hover:border-primary/50 transition-colors">
      {/* Icon */}
      <div className="flex justify-center mb-4">
        <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
          <IconComponent className="w-6 h-6 text-primary" />
        </div>
      </div>

      {/* Title */}
      <h3 className="text-center text-lg font-semibold mb-4">{title}</h3>

      {/* University Info */}
      <div className="flex items-center gap-3 justify-center mb-4">
        {universityLogo && (
          <img
            src={universityLogo}
            alt={universityName}
            className="w-8 h-8 object-contain"
          />
        )}
        <p className="text-sm text-muted-foreground">{universityName}</p>
      </div>

      {/* Record Value */}
      <div className="text-center mb-4">
        <p className="text-4xl font-bold text-primary">
          {recordHolder.value.toLocaleString()}
          {valueUnit && <span className="text-2xl ml-1">{valueUnit}</span>}
        </p>
      </div>

      {/* Expand/Collapse Button */}
      <div className="flex justify-center">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setExpanded(!expanded)}
          className="text-xs text-muted-foreground hover:text-foreground gap-1"
        >
          {expanded ? (
            <>
              Hide record holder <ChevronUp className="w-3 h-3" />
            </>
          ) : (
            <>
              View record holder <ChevronDown className="w-3 h-3" />
            </>
          )}
        </Button>
      </div>

      {/* Expanded Section */}
      {expanded && (
        <div className="mt-4 pt-4 border-t border-border animate-in slide-in-from-top-2">
          <div className="flex items-center gap-3 mb-3">
            {recordHolder.avatar ? (
              <img
                src={recordHolder.avatar}
                alt={recordHolder.displayName}
                className="w-10 h-10 rounded-full"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                <span className="text-sm font-medium">
                  {recordHolder.displayName.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                {recordHolder.displayName}
              </p>
              {recordHolder.isPublic && recordHolder.leetcodeUsername ? (
                <p className="text-xs text-muted-foreground truncate">
                  @{recordHolder.leetcodeUsername}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground italic">
                  Private profile
                </p>
              )}
            </div>
          </div>

          {recordHolder.isPublic && recordHolder.leetcodeUsername && (
            <a
              href={`https://leetcode.com/${recordHolder.leetcodeUsername}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <Button variant="outline" size="sm" className="w-full text-xs gap-2">
                View LeetCode Profile <ExternalLink className="w-3 h-3" />
              </Button>
            </a>
          )}
        </div>
      )}
    </div>
  );
};

export default RecordCard;
