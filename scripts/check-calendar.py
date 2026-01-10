import requests
import json
from datetime import datetime

# Fetch calendar data
response = requests.get('https://alfa-leetcode-api.onrender.com/misbahan/calendar?year=2026')
data = response.json()

print("=== Calendar Data from LeetCode API ===")
print(f"Current Streak: {data['streak']}")
print(f"Total Active Days: {data['totalActiveDays']}")
print()

calendar = json.loads(data['submissionCalendar'])

print("Submissions by date:")
for timestamp, count in sorted(calendar.items(), key=lambda x: int(x[0])):
    dt = datetime.fromtimestamp(int(timestamp))
    print(f"  {dt.strftime('%Y-%m-%d %a')}: {count} submissions")

print()
print(f"Jan 9 submissions: {calendar.get('1767830400', 'NONE')}")
print(f"Jan 10 submissions: {calendar.get('1768003200', 'NONE')}")  # Jan 10 at midnight

# Check if Jan 10 midnight timestamp exists
jan10_midnight = 1768003200
jan10_exists = str(jan10_midnight) in calendar
print(f"\nJan 10 (timestamp {jan10_midnight}) exists in calendar: {jan10_exists}")
if jan10_exists:
    print(f"Jan 10 has {calendar[str(jan10_midnight)]} submission(s)")
