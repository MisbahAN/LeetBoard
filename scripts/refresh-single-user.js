#!/usr/bin/env node

const { getAdmin, getFirestore } = require("./firebaseAdmin");

const admin = getAdmin();
const db = getFirestore();

const API_BASE_URL = "https://leetboard-ccvm.onrender.com";
const API_KEY = "b2b2b1472e77b1f719331d6ecfe1bdebe16e4ae8a60668e57d2ddbe32ce619a1";

function parseSubmissionCalendar(raw) {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return raw;
}

function computeSolvedWithinDays(calendar, days) {
  if (days <= 0) return 0;
  const nowSeconds = Math.floor(Date.now() / 1000);
  const cutoff = nowSeconds - days * 24 * 60 * 60;
  let total = 0;
  for (const [timestamp, submissions] of Object.entries(calendar)) {
    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || ts < cutoff) continue;
    total += submissions;
  }
  return total;
}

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

  // If no activity today or yesterday, streak is 0
  if (!activeDays.has(todayDay) && !activeDays.has(yesterdayDay)) {
    return 0;
  }

  // Start from today if active, otherwise from yesterday
  const startDay = activeDays.has(todayDay) ? todayDay : yesterdayDay;

  let streak = 0;
  for (let day = startDay; activeDays.has(day); day -= 1) {
    streak += 1;
  }
  return streak;
}

function computeLongestStreak(calendar) {
  const activeDays = Array.from(buildActiveDaySet(calendar)).sort((a, b) => a - b);
  if (activeDays.length === 0) return 0;
  let longest = 1;
  let current = 1;
  for (let i = 1; i < activeDays.length; i += 1) {
    if (activeDays[i] === activeDays[i - 1] + 1) {
      current += 1;
    } else {
      current = 1;
    }
    longest = Math.max(longest, current);
  }
  return longest;
}

async function refreshUser(username, uid) {
  console.log(`\n=== Refreshing user: ${username} ===`);

  try {
    const headers = {
      accept: "application/json",
      "x-api-key": API_KEY,
    };

    // Call Render API
    const [profileRes, calendarRes] = await Promise.all([
      fetch(`${API_BASE_URL}/${username}/profile`, {
        headers,
        method: "GET",
      }),
      fetch(
        `${API_BASE_URL}/${username}/calendar?year=${new Date().getFullYear()}`,
        { headers, method: "GET" }
      ),
    ]);

    if (!profileRes.ok || !calendarRes.ok) {
      const failedRequests = [
        !profileRes.ok && "profile",
        !calendarRes.ok && "calendar",
      ].filter(Boolean);
      throw new Error(`Failed API requests: ${failedRequests.join(", ")}`);
    }

    const profileData = await profileRes.json();
    const calendarData = await calendarRes.json();

    const now = new Date();
    const parsedCalendar = parseSubmissionCalendar(
      calendarData.submissionCalendar ?? null
    );

    // Compute aggregates
    const solvedLast30 = computeSolvedWithinDays(parsedCalendar, 30);
    const computedCurrentStreak = computeCurrentStreak(parsedCalendar);
    const longestStreak = computeLongestStreak(parsedCalendar);

    console.log(`\n📊 Computed stats:`);
    console.log(`  Total Solved: ${profileData.totalSolved ?? 0}`);
    console.log(`  Solved Last 30: ${solvedLast30}`);
    console.log(`  Current Streak: ${computedCurrentStreak} (API said: ${calendarData.streak})`);
    console.log(`  Longest Streak: ${longestStreak}`);

    // Get user data
    const userDoc = await db.collection("users").doc(uid).get();
    const userData = userDoc.data();

    // Update leaderboard document
    const leaderboardDoc = {
      uid,
      username,
      displayName: userData?.fullName ?? profileData.name ?? username,
      avatar: profileData.avatar ?? null,
      university: userData?.university ?? null,
      degreeLevel: userData?.degreeLevel ?? null,
      totalSolved: profileData.totalSolved ?? 0,
      solvedLast30,
      currentStreak: computedCurrentStreak,
      longestStreak,
      graduationYear: userData?.graduationYear ?? null,
      program: userData?.program ?? null,
      publicProfile: userData?.publicProfile ?? false,
      leetcodeProfilePublic: userData?.leetcodeProfilePublic ?? false,
      lastUpdatedAt: now,
    };

    await db
      .collection("leaderboards")
      .doc(username)
      .set(leaderboardDoc, { merge: true });

    console.log(`\n✅ Successfully updated leaderboard document for ${username}`);
    console.log(`   Current streak updated from 49 to ${computedCurrentStreak}`);
  } catch (error) {
    console.error(`\n❌ Error refreshing ${username}:`, error.message);
    throw error;
  }
}

async function main() {
  const username = process.argv[2] || "misbahan";

  // Get user ID from users collection
  const usersSnapshot = await db
    .collection("users")
    .where("leetcodeUsername", "==", username)
    .limit(1)
    .get();

  if (usersSnapshot.empty) {
    console.error(`User with leetcode username "${username}" not found`);
    process.exit(1);
  }

  const uid = usersSnapshot.docs[0].id;
  await refreshUser(username, uid);

  console.log("\n🔄 Running cache sync...");
  // Run sync-leaderboard to update cache
  const { execSync } = require("child_process");
  execSync("GOOGLE_CLOUD_PROJECT=leetboard-misbahan node scripts/sync-leaderboard.js", {
    stdio: "inherit",
  });

  console.log("\n✅ All done!");
  process.exit(0);
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
