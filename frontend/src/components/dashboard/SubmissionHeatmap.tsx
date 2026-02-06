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
import { convertCalendarData } from "@/lib/calendarUtils";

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
 * Get color class based on submission count
 * Brightened for better contrast
 */
const getIntensityClass = (count: number): string => {
  if (count === 0) return "bg-muted/50";
  if (count === 1) return "bg-easy/40";
  if (count <= 3) return "bg-easy/60";
  if (count <= 5) return "bg-easy/75";
  if (count <= 8) return "bg-easy/90";
  return "bg-easy";
};

const SubmissionHeatmap = ({ submissionCalendar, year, streak, availableYears, onYearChange }: SubmissionHeatmapProps) => {
  // Local state for selected year
  const [selectedYear, setSelectedYear] = useState(year);

  // Convert the calendar data to Pacific Time
  const normalizedCalendar = useMemo(() => {
    return convertCalendarData(submissionCalendar);
  }, [submissionCalendar]);

  // Generate years to show from calendar data if not provided
  const yearsToShow = useMemo(() => {
    const years = new Set<number>();

    // Always include the current year
    years.add(year);

    if (availableYears && availableYears.length > 0) {
      // Add all available years from props
      availableYears.forEach(y => years.add(y));
    } else if (submissionCalendar && Object.keys(submissionCalendar).length > 0) {
      // Extract years from calendar data
      Object.keys(normalizedCalendar).forEach((dateStr) => {
        const yearNum = parseInt(dateStr.split("-")[0], 10);
        if (!isNaN(yearNum)) {
          years.add(yearNum);
        }
      });
    }

    return Array.from(years).sort((a, b) => b - a); // Sort descending (newest first)
  }, [availableYears, normalizedCalendar, submissionCalendar, year]);

  // Check if we have any activity across any years
  const hasAnyActivity = yearsToShow.length > 0;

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

    // Pacific Time formatter for consistent date keys
    const ptFormatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });

    // Generate all weeks until we pass the end date
    while (currentDate <= endDate) {
      // Use Pacific Time for date string to match convertCalendarData
      const dateStr = ptFormatter.format(currentDate);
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
          dateStr: ptFormatter.format(currentDate),
          count: 0,
          isCurrentYear: false, // Mark as transparent
        });
        currentDate.setDate(currentDate.getDate() + 1);
      }
      result.push(currentWeek);
    }

    return { weeks: result, monthLabels: labels, totalSubmissions: total };
  }, [displayYear, normalizedCalendar]);

  // Calculate stats: this week, this month
  const stats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let thisWeekCount = 0;
    let thisMonthCount = 0;

    // This Week: Last 7 days including today
    for (let i = 0; i < 7; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      // Format date to match normalizedCalendar keys (YYYY-MM-DD)
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;
      thisWeekCount += normalizedCalendar[dateStr] || 0;
    }

    // This Month: All days in current month so far
    const thisMonth = today.getMonth();
    const thisYear = today.getFullYear();
    for (let day = 1; day <= today.getDate(); day++) {
      const date = new Date(thisYear, thisMonth, day);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const dayStr = String(date.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${dayStr}`;
      thisMonthCount += normalizedCalendar[dateStr] || 0;
    }

    return {
      thisWeek: thisWeekCount,
      thisMonth: thisMonthCount,
    };
  }, [normalizedCalendar]);

  // Empty state
  if (!hasAnyActivity) {
    return (
      <div className="bg-card rounded-xl border border-border p-6 transition-all duration-200 hover:shadow-lg hover:shadow-primary/10 hover:border-primary/30">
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
    <div className="bg-card rounded-xl border border-border p-5 transition-all duration-200 hover:shadow-lg hover:shadow-primary/10 hover:border-primary/30">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4">
        <div className="flex flex-wrap items-center gap-2 sm:gap-4 min-w-0">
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

        <div className="flex flex-wrap items-center gap-2 sm:gap-4 self-end sm:self-auto">
          {/* Optional streak display - only show for current year */}
          {streak && displayYear === year && (
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              {/* Current Streak */}
              <div className="flex items-center gap-1.5">
                <Flame
                  className={`w-4 h-4 text-primary ${
                    streak.currentStreak > 0 ? 'animate-pulse-flame' : ''
                  }`}
                />
                <span className="text-sm font-medium">{streak.currentStreak}</span>
                <span className="text-xs text-muted-foreground">day streak</span>
              </div>
              {/* Longest Streak */}
              <div className="flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium">{streak.longestStreak}</span>
                <span className="text-xs text-muted-foreground">longest</span>
              </div>
            </div>
          )}

          {/* Year selector - always show (GitHub/LeetCode convention) */}
          <Select value={displayYear.toString()} onValueChange={handleYearChange}>
            <SelectTrigger className="w-[84px] sm:w-[100px] h-8 text-xs">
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
                  // Get today in Pacific Time for consistent comparison
                  const todayPT = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }));
                  todayPT.setHours(0, 0, 0, 0);
                  const isFuture = day.date > todayPT;
                  const isToday = day.date.getTime() === todayPT.getTime();

                  return (
                    <Tooltip key={day.dateStr}>
                      <TooltipTrigger asChild>
                        <div
                          className={`w-[12px] h-[12px] rounded-sm border transition-all
                            ${!day.isCurrentYear ? "bg-transparent border-transparent" :
                              isFuture ? "bg-muted/30 border-border/20" :
                              isToday ? getIntensityClass(day.count) + " border-primary ring-1 ring-primary/50" :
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
                          <div className="text-sm">
                            <p className="font-medium">
                              {isFuture ? "No submissions yet" : `${day.count} submission${day.count !== 1 ? "s" : ""}`}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {day.date.toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              })}
                            </p>
                          </div>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Legend and Stats */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-4">
          {/* Stats - only show for current year */}
          {displayYear === year && (
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">This Week:</span>
                <span className="text-sm font-semibold">{stats.thisWeek}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">This Month:</span>
                <span className="text-sm font-semibold">{stats.thisMonth}</span>
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground self-end sm:self-auto">
            <span>Less</span>
            <div className="flex gap-1">
              <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-muted/50" />
              <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy/40" />
              <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy/60" />
              <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy/75" />
              <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy/90" />
              <div className="w-[12px] h-[12px] rounded-sm border border-border/30 bg-easy" />
            </div>
            <span>More</span>
          </div>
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
