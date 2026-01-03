/**
 * Converts Firestore calendar data format to heatmap-compatible format
 * Uses Pacific Time to align with LeetCode's daily reset (midnight PT)
 *
 * Firestore format: { "1609459200": 3, "1609545600": 5 } (Unix timestamps as keys)
 * Heatmap format: { "2021-01-01": 3, "2021-01-02": 5 } (ISO date strings as keys)
 *
 * @param firestoreCalendar - Calendar data from Firestore with Unix timestamps as keys
 * @returns Calendar data with ISO date strings (YYYY-MM-DD) as keys in Pacific Time
 */
export function convertCalendarData(
  firestoreCalendar: Record<string, number> | undefined | null
): Record<string, number> {
  if (!firestoreCalendar) return {};

  const converted: Record<string, number> = {};

  for (const [timestamp, count] of Object.entries(firestoreCalendar)) {
    // Convert Unix timestamp (seconds) to milliseconds
    const date = new Date(parseInt(timestamp) * 1000);

    // Convert to Pacific Time and extract date
    const ptDateStr = date.toLocaleString('en-US', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });

    // Parse MM/DD/YYYY to YYYY-MM-DD format
    const [month, day, year] = ptDateStr.split(',')[0].split('/');
    const dateString = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;

    // Accumulate if same date appears multiple times
    converted[dateString] = (converted[dateString] || 0) + count;
  }

  return converted;
}
