#!/usr/bin/env node

// This script debugs the current streak calculation for misbahan
const submissionCalendarRaw = "{\"1741824000\": 5, \"1742601600\": 3, \"1742688000\": 1, \"1742774400\": 2, \"1746662400\": 1, \"1747180800\": 1, \"1747353600\": 5, \"1747440000\": 1, \"1747526400\": 1, \"1747612800\": 2, \"1747699200\": 3, \"1747785600\": 7, \"1747872000\": 8, \"1747958400\": 1, \"1748044800\": 1, \"1748131200\": 2, \"1748217600\": 1, \"1748304000\": 10, \"1748390400\": 4, \"1748476800\": 1, \"1748563200\": 3, \"1748649600\": 2, \"1748736000\": 1, \"1748822400\": 3, \"1748908800\": 1, \"1748995200\": 1, \"1749081600\": 2, \"1749168000\": 1, \"1749340800\": 1, \"1749427200\": 1, \"1749513600\": 1, \"1749600000\": 4, \"1749686400\": 1, \"1749772800\": 1, \"1749859200\": 8, \"1749945600\": 1, \"1750032000\": 14, \"1750118400\": 1, \"1750204800\": 1, \"1750291200\": 2, \"1750377600\": 1, \"1750464000\": 1, \"1750550400\": 1, \"1750636800\": 2, \"1750723200\": 8, \"1750809600\": 8, \"1750896000\": 8, \"1750982400\": 7, \"1751068800\": 12, \"1751155200\": 1, \"1751241600\": 4, \"1751328000\": 2, \"1751414400\": 4, \"1751500800\": 3, \"1751587200\": 16, \"1751673600\": 8, \"1751760000\": 2, \"1751846400\": 3, \"1752019200\": 5, \"1752105600\": 31, \"1752192000\": 6, \"1752278400\": 9, \"1752364800\": 4, \"1752451200\": 1, \"1752537600\": 1, \"1752624000\": 24, \"1752710400\": 1, \"1752796800\": 2, \"1752883200\": 5, \"1753142400\": 1, \"1753228800\": 1, \"1753315200\": 1, \"1753401600\": 1, \"1753488000\": 7, \"1753574400\": 9, \"1753660800\": 10, \"1753747200\": 1, \"1753833600\": 1, \"1753920000\": 8, \"1754006400\": 8, \"1754092800\": 13, \"1754179200\": 2, \"1754265600\": 9, \"1754352000\": 6, \"1754438400\": 1, \"1754524800\": 11, \"1754611200\": 7, \"1754784000\": 14, \"1754870400\": 1, \"1754956800\": 1, \"1755043200\": 11, \"1755129600\": 2, \"1755216000\": 2, \"1755302400\": 9, \"1755388800\": 5, \"1755475200\": 2, \"1755561600\": 1, \"1755648000\": 10, \"1755734400\": 10, \"1755820800\": 12, \"1755907200\": 2, \"1755993600\": 2, \"1756080000\": 1, \"1756166400\": 3, \"1756252800\": 5, \"1756339200\": 12, \"1756425600\": 5, \"1756512000\": 28, \"1756598400\": 1, \"1756684800\": 6, \"1756771200\": 7, \"1756857600\": 4, \"1756944000\": 1, \"1757030400\": 2, \"1757116800\": 6, \"1757203200\": 10, \"1757289600\": 8, \"1757376000\": 5, \"1757462400\": 14, \"1757548800\": 1, \"1757635200\": 2, \"1757721600\": 2, \"1757808000\": 1, \"1757894400\": 1, \"1757980800\": 1, \"1758067200\": 1, \"1758153600\": 1, \"1758240000\": 2, \"1758326400\": 1, \"1758412800\": 1, \"1758499200\": 3, \"1758585600\": 3, \"1758672000\": 1, \"1758758400\": 1, \"1758844800\": 1, \"1758931200\": 1, \"1759104000\": 1, \"1759190400\": 3, \"1759276800\": 1, \"1759363200\": 1, \"1759449600\": 1, \"1760400000\": 3, \"1762992000\": 2, \"1763078400\": 2, \"1763251200\": 3, \"1763337600\": 2, \"1763424000\": 3, \"1763510400\": 3, \"1763596800\": 1, \"1763683200\": 1, \"1763769600\": 7, \"1763856000\": 4, \"1764028800\": 3, \"1764201600\": 2, \"1764288000\": 1, \"1764374400\": 5, \"1764460800\": 2, \"1764547200\": 1, \"1764633600\": 5, \"1764720000\": 1, \"1765065600\": 10, \"1765152000\": 2, \"1765324800\": 2, \"1765411200\": 2, \"1765756800\": 4, \"1765843200\": 1, \"1766016000\": 1, \"1766188800\": 1, \"1766361600\": 2, \"1766448000\": 3, \"1766793600\": 3}";

const submissionCalendar = JSON.parse(submissionCalendarRaw);

console.log("=== Debugging Current Streak Calculation ===\n");

// Current code logic (AFTER the fix)
function buildActiveDaySet(calendar) {
  const days = new Set();
  for (const [timestamp, submissions] of Object.entries(calendar)) {
    if (submissions <= 0) continue;
    const ts = Number(timestamp);
    if (!Number.isFinite(ts)) continue;
    // timestamp is in seconds from API, convert to milliseconds then to day number
    const dayNumber = Math.floor((ts * 1000) / (24 * 60 * 60 * 1000));
    days.add(dayNumber);
  }
  return days;
}

function computeCurrentStreak(calendar) {
  const activeDays = buildActiveDaySet(calendar);
  const todayDay = Math.floor(Date.now() / (24 * 60 * 60 * 1000));
  const yesterdayDay = todayDay - 1;

  console.log(`Today's day number: ${todayDay}`);
  console.log(`Yesterday's day number: ${yesterdayDay}`);
  console.log(`Total active days: ${activeDays.size}`);

  // Convert to array and sort to see recent days
  const sortedDays = Array.from(activeDays).sort((a, b) => b - a);
  console.log(`\nMost recent 10 active days:`);
  sortedDays.slice(0, 10).forEach(day => {
    const date = new Date(day * 24 * 60 * 60 * 1000);
    const isToday = day === todayDay;
    const isYesterday = day === yesterdayDay;
    console.log(`  Day ${day}: ${date.toISOString().split('T')[0]} ${isToday ? '(TODAY)' : ''} ${isYesterday ? '(YESTERDAY)' : ''}`);
  });

  // If no activity today or yesterday, streak is 0
  if (!activeDays.has(todayDay) && !activeDays.has(yesterdayDay)) {
    console.log("\n❌ No activity today or yesterday - streak is 0");
    return 0;
  }

  // Start from today if active, otherwise from yesterday
  const startDay = activeDays.has(todayDay) ? todayDay : yesterdayDay;
  console.log(`\n✅ Starting streak calculation from day ${startDay} (${activeDays.has(todayDay) ? 'today' : 'yesterday'})`);

  let streak = 0;
  for (let day = startDay; activeDays.has(day); day -= 1) {
    streak += 1;
    if (streak <= 10) {
      const date = new Date(day * 24 * 60 * 60 * 1000);
      console.log(`  Day ${day} (${date.toISOString().split('T')[0]}): streak = ${streak}`);
    }
  }

  console.log(`\n📊 Final calculated streak: ${streak}`);
  return streak;
}

const calculatedStreak = computeCurrentStreak(submissionCalendar);

console.log("\n=== Summary ===");
console.log(`API reported streak: 49`);
console.log(`Our calculated streak: ${calculatedStreak}`);
console.log(`User says actual streak: 1`);

// Let's also check the actual dates
console.log("\n=== Calendar Entries (last 10) ===");
const entries = Object.entries(submissionCalendar)
  .map(([ts, count]) => ({
    timestamp: Number(ts),
    count,
    date: new Date(Number(ts) * 1000).toISOString().split('T')[0]
  }))
  .sort((a, b) => b.timestamp - a.timestamp)
  .slice(0, 10);

entries.forEach(entry => {
  console.log(`${entry.date}: ${entry.count} submissions (timestamp: ${entry.timestamp})`);
});

console.log("\n=== Today's Information ===");
const now = new Date();
console.log(`Current time: ${now.toISOString()}`);
console.log(`Current time (ms): ${Date.now()}`);
console.log(`Current time (seconds): ${Math.floor(Date.now() / 1000)}`);
console.log(`Current day: ${now.toISOString().split('T')[0]}`);
