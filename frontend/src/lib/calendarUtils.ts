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
    // Validate timestamp
    const timestampNum = parseInt(timestamp, 10);
    if (isNaN(timestampNum) || timestampNum < 0) {
      continue; // Skip invalid timestamps
    }

    // Convert Unix timestamp (seconds) to milliseconds
    const date = new Date(timestampNum * 1000);

    // Convert to Pacific Time using Intl.DateTimeFormat (en-CA gives YYYY-MM-DD format)
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const dateString = formatter.format(date);

    // Accumulate if same date appears multiple times
    converted[dateString] = (converted[dateString] || 0) + count;
  }

  return converted;
}
