import { useState, type MouseEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { Flame, Trophy, Code2, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./RecordCard.css";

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
  icon: LucideIcon;
  valueUnit?: string; // e.g., "days"
  isExpanded?: boolean;
  onToggle?: () => void;
}

const RecordCard = ({
  title,
  recordHolder,
  universityName,
  universityLogo,
  icon: IconComponent,
  valueUnit,
  isExpanded,
  onToggle,
}: RecordCardProps) => {
  // Each RecordCard instance has its own independent expanded state
  const [internalExpanded, setInternalExpanded] = useState(false);
  const expanded = typeof isExpanded === "boolean" ? isExpanded : internalExpanded;

  const handleToggle = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();

    if (onToggle) {
      onToggle();
    } else {
      setInternalExpanded((prev) => !prev);
    }
  };

  return (
    <div className="record-card">
      {/* Gradient border background */}
      <div className="card-glow"></div>

      <div className="card-content">
        {/* Icon */}
        <div className="icon-container">
          <div className="icon-badge">
            <IconComponent className="w-6 h-6" />
          </div>
        </div>

        {/* Title */}
        <h3 className="record-title">{title}</h3>

        {/* University Info */}
        <div className="university-info">
          {universityLogo && (
            <img
              src={universityLogo}
              alt={universityName}
              className="university-logo"
            />
          )}
          <p className="university-name">{universityName}</p>
        </div>

        {/* Record Value */}
        <div className="record-value-container">
          <p className="record-value">
            {recordHolder.value.toLocaleString()}
            {valueUnit && <span className="value-unit">{valueUnit}</span>}
          </p>
        </div>

        {/* Expand/Collapse Button */}
        <div className="expand-button-container">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleToggle}
            className="expand-button"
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
          <div className="expanded-section">
            <div className="record-holder-info">
              {recordHolder.avatar ? (
                <img
                  src={recordHolder.avatar}
                  alt={recordHolder.displayName}
                  className="holder-avatar"
                />
              ) : (
                <div className="holder-avatar-fallback">
                  <span>
                    {recordHolder.displayName.charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
              <div className="holder-details">
                <p className="holder-name">
                  {recordHolder.displayName}
                </p>
                {recordHolder.isPublic && recordHolder.leetcodeUsername ? (
                  <p className="holder-username">
                    @{recordHolder.leetcodeUsername}
                  </p>
                ) : (
                  <p className="holder-private">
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
    </div>
  );
};

export default RecordCard;
