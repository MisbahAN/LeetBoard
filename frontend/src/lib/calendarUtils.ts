/**
 * Converts Firestore calendar data format to heatmap-compatible format
 *
 * Firestore format: { "1609459200": 3, "1609545600": 5 } (Unix timestamps as keys)
 * Heatmap format: { "2021-01-01": 3, "2021-01-02": 5 } (ISO date strings as keys)
 *
 * @param firestoreCalendar - Calendar data from Firestore with Unix timestamps as keys
 * @returns Calendar data with ISO date strings (YYYY-MM-DD) as keys
 */
export function convertCalendarData(
  firestoreCalendar: Record<string, number> | undefined | null
): Record<string, number> {
  if (!firestoreCalendar) return {};

  const converted: Record<string, number> = {};

  for (const [timestamp, count] of Object.entries(firestoreCalendar)) {
    // Convert Unix timestamp (seconds) to milliseconds and create Date object
    const date = new Date(parseInt(timestamp) * 1000);

    // Format as YYYY-MM-DD
    const dateString = date.toISOString().split('T')[0];

    converted[dateString] = count;
  }

  return converted;
}
