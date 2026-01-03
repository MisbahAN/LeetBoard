import { useMemo, useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Flame, Trophy } from "lucide-react";

/**
 * Props for the SubmissionHeatmap component
 *
 * @param submissionCalendar - Record where keys are unix timestamps (in seconds)
 *                              or date strings (YYYY-MM-DD), values are submission counts
 * @param year - The year to display
 * @param streak - Optional streak information to display alongside the heatmap
 * @param availableYears - Optional array of years available for selection
 * @param onYearChange - Optional callback when year is changed
 */
interface SubmissionHeatmapProps {
  submissionCalendar?: Record<string, number>;
  year: number;
  streak?: {
    currentStreak: number;
    longestStreak: number;
  };
  availableYears?: number[];
  onYearChange?: (year: number) => void;
}

interface DayCell {
  date: Date;
  dateStr: string;
  count: number;
  isCurrentYear: boolean;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Normalize calendar keys to YYYY-MM-DD format
 * Handles both unix timestamps (seconds) and date strings
 */
const normalizeCalendar = (calendar: Record<string, number>): Record<string, number> => {
  const normalized: Record<string, number> = {};
  
  Object.entries(calendar).forEach(([key, value]) => {
    let dateStr: string;
    
    // Check if key is a unix timestamp (all digits, reasonable length)
    if (/^\d{10}$/.test(key)) {
      // Unix timestamp in seconds
      const date = new Date(parseInt(key, 10) * 1000);
      dateStr = date.toISOString().split("T")[0];
    } else if (/^\d{13}$/.test(key)) {
      // Unix timestamp in milliseconds
      const date = new Date(parseInt(key, 10));
      dateStr = date.toISOString().split("T")[0];
    } else {
      // Assume it's already a date string
      dateStr = key;
    }
    
    // Accumulate if same date appears multiple times
    normalized[dateStr] = (normalized[dateStr] || 0) + value;
  });
  
  return normalized;
};

/**
 * Get color class based on submission count
 */
const getIntensityClass = (count: number): string => {
  if (count === 0) return "bg-muted/50";
  if (count === 1) return "bg-easy/25";
  if (count <= 3) return "bg-easy/40";
  if (count <= 5) return "bg-easy/60";
  if (count <= 8) return "bg-easy/80";
  return "bg-easy";
};

/**
 * Format date for tooltip display
 */
const formatDateForTooltip = (date: Date): string => {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

const SubmissionHeatmap = ({ submissionCalendar, year, streak, availableYears, onYearChange }: SubmissionHeatmapProps) => {
  // Local state for selected year
  const [selectedYear, setSelectedYear] = useState(year);

  // Check if we have any data
  const hasData = submissionCalendar && Object.keys(submissionCalendar).length > 0;

  // Normalize the calendar data
  const normalizedCalendar = useMemo(() => {
    if (!submissionCalendar) return {};
    return normalizeCalendar(submissionCalendar);
  }, [submissionCalendar]);

  // Generate years to show from calendar data if not provided
  const yearsToShow = useMemo(() => {
    const years = new Set<number>();

    // Always include the current year
    years.add(year);

    if (availableYears && availableYears.length > 0) {
      // Add all available years from props
      availableYears.forEach(y => years.add(y));
    } else if (hasData) {
      // Extract years from calendar data
      Object.keys(normalizedCalendar).forEach((dateStr) => {
        const yearNum = parseInt(dateStr.split("-")[0], 10);
        if (!isNaN(yearNum)) {
          years.add(yearNum);
        }
      });
    }

    return Array.from(years).sort((a, b) => b - a); // Sort descending (newest first)
  }, [availableYears, normalizedCalendar, hasData, year]);

  // Handle year change
  const handleYearChange = (newYear: string) => {
    const yearNum = parseInt(newYear, 10);
    setSelectedYear(yearNum);
    onYearChange?.(yearNum);
  };

  // Use selectedYear for rendering
  const displayYear = selectedYear;

  // Generate the grid for the specified year
  const { weeks, monthLabels, totalSubmissions } = useMemo(() => {
    const result: DayCell[][] = [];
    const labels: { month: string; weekIndex: number }[] = [];
    let total = 0;

    // Get today's date (normalized to midnight)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Start from January 1st of the year
    const startDate = new Date(displayYear, 0, 1);
    // Always show the full year (GitHub/LeetCode convention)
    const endDate = new Date(displayYear, 11, 31);

    // Adjust start to the Sunday of that week
    const startDayOfWeek = startDate.getDay();
    const adjustedStart = new Date(startDate);
    adjustedStart.setDate(adjustedStart.getDate() - startDayOfWeek);

    let currentWeek: DayCell[] = [];
    const currentDate = new Date(adjustedStart);
    let lastMonth = -1;

    // Generate all weeks until we pass the end date
    while (currentDate <= endDate) {
      const dateStr = currentDate.toISOString().split("T")[0];
      const isCurrentYear = currentDate.getFullYear() === displayYear;
      const isFutureDate = currentDate > today;

      // Get submission count (0 for future dates)
      const count = isFutureDate ? 0 : (normalizedCalendar[dateStr] || 0);

      // Add to total only if not future and is current year
      if (isCurrentYear && !isFutureDate) {
        total += count;
      }

      // Track month changes for labels
      if (isCurrentYear && currentDate.getMonth() !== lastMonth) {
        labels.push({
          month: MONTHS[currentDate.getMonth()],
          weekIndex: result.length,
        });
        lastMonth = currentDate.getMonth();
      }

      currentWeek.push({
        date: new Date(currentDate),
        dateStr,
        count,
        isCurrentYear, // Render all days of the year, future days will show as muted
      });

      // Complete week
      if (currentWeek.length === 7) {
        result.push(currentWeek);
        currentWeek = [];
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Complete the last week with transparent cells if needed
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) {
        currentWeek.push({
          date: new Date(currentDate),
          dateStr: currentDate.toISOString().split("T")[0],
          count: 0,
          isCurrentYear: false, // Mark as transparent
        });
        currentDate.setDate(currentDate.getDate() + 1);
      }
      result.push(currentWeek);
    }

    return { weeks: result, monthLabels: labels, totalSubmissions: total };
  }, [displayYear, normalizedCalendar]);

  // Empty state
  if (!hasData) {
    return (
      <div className="bg-card rounded-xl border border-border p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm text-muted-foreground">activity</h3>
          <span className="text-sm text-muted-foreground">{year}</span>
        </div>
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <p>no activity data yet</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl border border-border p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <h3 className="text-sm text-muted-foreground">activity</h3>
          <span className="text-xs text-muted-foreground">
            {totalSubmissions} submissions in {displayYear}
          </span>
          {/* Viewing label when not current year */}
          {displayYear !== year && (
            <span className="text-xs font-medium text-primary">
              Viewing {displayYear}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          {/* Optional streak display - only show for current year */}
          {streak && displayYear === year && (
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium">{streak.currentStreak}</span>
                <span className="text-xs text-muted-foreground">day streak</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium">{streak.longestStreak}</span>
                <span className="text-xs text-muted-foreground">longest</span>
              </div>
            </div>
          )}

          {/* Year selector - always show (GitHub/LeetCode convention) */}
          <Select value={displayYear.toString()} onValueChange={handleYearChange}>
            <SelectTrigger className="w-[100px] h-8 text-xs">
              <SelectValue placeholder={displayYear.toString()} />
            </SelectTrigger>
            <SelectContent>
              {yearsToShow.map((yr) => (
                <SelectItem key={yr} value={yr.toString()}>
                  {yr}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Heatmap grid */}
      <div className="overflow-x-auto md:overflow-x-visible pb-4 scrollbar-thin scrollbar-thumb-border/50 scrollbar-track-transparent hover:scrollbar-thumb-border/70">
        {/* Month labels */}
        <div className="flex mb-2">
          <div className="w-8 flex-shrink-0" /> {/* Spacer for day labels */}
          <div className="flex relative flex-1">
            {monthLabels.map((label, i) => (
              <span
                key={`${label.month}-${i}`}
                className="text-xs text-muted-foreground absolute"
                style={{ left: `${label.weekIndex * 15}px` }}
              >
                {label.month}
              </span>
            ))}
          </div>
        </div>

        <div className="flex gap-[3px] mt-4">
          {/* Day labels */}
          <div className="flex flex-col gap-[3px] text-xs text-muted-foreground w-8 flex-shrink-0">
            {DAYS.map((day, i) => (
              <div key={day} className="h-[12px] flex items-center">
                {i % 2 === 1 && (
                  <span className="text-[10px]">{day.slice(0, 3)}</span>
                )}
              </div>
            ))}
          </div>

          {/* Grid */}
          <div className="flex gap-[3px]">
            {weeks.map((week, weekIndex) => (
              <div key={weekIndex} className="flex flex-col gap-[3px]">
                {week.map((day) => {
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const isFuture = day.date > today;

                  return (
                    <Tooltip key={day.dateStr}>
                      <TooltipTrigger asChild>
                        <div
                          className={`w-[12px] h-[12px] rounded-sm border transition-all
                            ${!day.isCurrentYear ? "bg-transparent border-transparent" :
                              isFuture ? "bg-muted/30 border-border/20" :
                              getIntensityClass(day.count) + " border-border/30"}
                            ${day.isCurrentYear && !isFuture ? "cursor-pointer hover:border-foreground/40" : ""}
                          `}
                        />
                      </TooltipTrigger>
                      {day.isCurrentYear && (
                        <TooltipContent
                          side="top"
                          className="bg-popover border-border px-3 py-2"
                        >
                          <p className="font-medium text-sm">
                            {isFuture ? "No submissions yet" : `${day.count} submission${day.count !== 1 ? "s" : ""}`}
                          </p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-end gap-2 mt-4 text-xs text-muted-foreground">
          <span>Less</span>
          <div className="flex gap-1">
            <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-muted/50" />
            <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy/25" />
            <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy/40" />
            <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy/60" />
            <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy/80" />
            <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy" />
          </div>
          <span>More</span>
        </div>
        {/* Timezone helper text */}
        <div className="flex items-center justify-end mt-2 text-xs text-muted-foreground">
          <span>Dates align with LeetCode (Pacific Time)</span>
        </div>
      </div>
    </div>
  );
};

export default SubmissionHeatmap;
