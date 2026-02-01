import {onSchedule} from "firebase-functions/v2/scheduler";
import {logger} from "firebase-functions/logger";
import {getFirestore, FieldValue} from "firebase-admin/firestore";
import {chunkArray, sleep} from "./utils";
import {computeLongestStreakAllTime} from "../index";

const db = getFirestore();

const DEFAULT_API_BASE_URL = "https://leetboard-ccvm.onrender.com";
const API_BASE_URL = (process.env.LEETBOARD_API_BASE_URL ?? DEFAULT_API_BASE_URL)
  .replace(/\/+$/, "");
const API_KEY = process.env.LEETBOARD_API_KEY;

interface User {
  uid: string;
  leetcodeUsername: string;
}

interface RenderProfileStats {
  username?: string;
  name?: string;
  avatar?: string;
  totalSolved?: number;
  easySolved?: number;
  mediumSolved?: number;
  hardSolved?: number;
  [key: string]: any;
}

interface RenderCalendarResponse {
  activeYears?: number[];
  streak?: number;
  totalActiveDays?: number;
  dccBadges?: Array<Record<string, unknown>>;
  submissionCalendar?: string;
  [key: string]: any;
}

type SubmissionCalendarMap = Record<string, number>;

/**
 * Scheduled function that runs every hour
 * Refreshes all verified users' LeetCode data in batches
 */
export const refreshLeaderboardData = onSchedule(
  {
    schedule: "0 * * * *", // Every hour at :00
    timeZone: "America/Edmonton",
    region: "us-central1",
    timeoutSeconds: 540,
    memory: "512MiB",
    secrets: ["LEETBOARD_API_KEY"],
  },
  async (event) => {
    logger.info("Starting hourly leaderboard refresh");

    // 1. Get all verified users
    const usersSnapshot = await db
      .collection("users")
      .where("leetcodeVerified", "==", true)
      .get();

    const users: User[] = usersSnapshot.docs.map(doc => ({
      uid: doc.id,
      leetcodeUsername: doc.data().leetcodeUsername,
    }));

    logger.info(`Found ${users.length} verified users to refresh`);

    if (users.length === 0) {
      logger.info("No verified users found, skipping refresh");
      return;
    }

    // 2. Split into batches of 50
    const batches = chunkArray(users, 50);
    logger.info(`Processing ${batches.length} batches (50 users each)`);

    // 3. Process each batch with 1-minute delay
    for (let i = 0; i < batches.length; i++) {
      logger.info(`Processing batch ${i + 1}/${batches.length}`);
      await processBatch(batches[i]);

      if (i < batches.length - 1) {
        logger.info("Waiting 60 seconds before next batch");
        await sleep(60000); // 1 minute delay
      }
    }

    logger.info("All batches complete, triggering cache rebuild");

    // 4. Rebuild cache after all batches complete
    try {
      await rebuildCache();
      logger.info("Cache rebuild complete");
    } catch (error) {
      logger.error("Cache rebuild failed", {error});
    }

    logger.info(`Hourly refresh complete: ${users.length} users refreshed`);
  }
);

async function processBatch(users: User[]) {
  const promises = users.map(user => refreshUserData(user, 0));

  // Process batch in parallel (50 concurrent API calls)
  const results = await Promise.allSettled(promises);

  // Log failures but don't throw
  results.forEach((result, idx) => {
    if (result.status === "rejected") {
      logger.error(`Failed to refresh user ${users[idx].uid}:`, result.reason);
    }
  });
}

async function refreshUserData(user: User, retryCount: number = 0) {
  const {uid, leetcodeUsername} = user;
  const MAX_RETRIES = 3;

  try {
    if (!API_BASE_URL || !API_KEY) {
      throw new Error("Render API not configured");
    }

    const fetchFn = globalThis.fetch;
    if (!fetchFn) {
      throw new Error("This runtime does not provide fetch().");
    }

    const headers = {
      accept: "application/json",
      "x-api-key": API_KEY,
    };

    // Create abort controller for 30-second timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      // Call Render API using fetch with timeout
      const [profileRes, calendarRes, badgesRes] = await Promise.all([
        fetchFn(`${API_BASE_URL}/${leetcodeUsername}/profile`, {
          headers,
          method: "GET",
          signal: controller.signal,
        }),
        fetchFn(
          `${API_BASE_URL}/${leetcodeUsername}/calendar?year=${new Date().getFullYear()}`,
          {headers, method: "GET", signal: controller.signal}
        ),
        fetchFn(`${API_BASE_URL}/${leetcodeUsername}/badges`, {
          headers,
          method: "GET",
          signal: controller.signal,
        }),
      ]);

      clearTimeout(timeoutId);

      if (!profileRes.ok || !calendarRes.ok || !badgesRes.ok) {
        const failedRequests = [
          !profileRes.ok && "profile",
          !calendarRes.ok && "calendar",
          !badgesRes.ok && "badges",
        ].filter(Boolean);
        throw new Error(`Failed API requests: ${failedRequests.join(", ")}`);
      }

      const profileData = (await profileRes.json()) as RenderProfileStats;
      const calendarData = (await calendarRes.json()) as RenderCalendarResponse;

      const now = new Date();
      const parsedCalendar = parseSubmissionCalendar(calendarData.submissionCalendar ?? null);

      // Compute aggregates - always compute from calendar data, don't trust API streak value
      const solvedLast30 = computeSolvedCurrentMonth(parsedCalendar); // Current calendar month, not rolling 30 days
      const computedCurrentStreak = computeCurrentStreak(parsedCalendar);
      // Compute all-time longest streak across all active years
      const activeYears = calendarData.activeYears || [new Date().getFullYear()];
      const longestStreak = await computeLongestStreakAllTime(leetcodeUsername, activeYears);

      // Get user data for graduation year and program
      const userDoc = await db.collection("users").doc(uid).get();
      const userData = userDoc.data();

      // Update user document with LeetCode avatar
      // Always update to ensure consistency, even if avatar hasn't changed
      if (profileData.avatar) {
        await db.collection("users").doc(uid).update({
          leetcodeAvatar: profileData.avatar,
        });
      }

      // Prepare documents
      // Priority for avatar: LeetCode avatar (current) → LeetCode avatar (cached) → Google photo → null
      // Use defensive chaining to handle undefined profileData
      const avatar = profileData?.avatar ?? userData?.leetcodeAvatar ?? userData?.photoURL ?? null;

      const leaderboardDoc = {
        uid,
        username: leetcodeUsername,
        displayName: userData?.fullName ?? profileData.name ?? leetcodeUsername, // Use users.fullName first
        avatar,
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

      // Write to Firestore (leaderboards collection only for now)
      await db
        .collection("leaderboards")
        .doc(leetcodeUsername)
        .set(leaderboardDoc, {merge: true});

      logger.info(`Refreshed user ${uid} (${leetcodeUsername})`);
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (error) {
    // Retry logic for rate limiting with max attempts
    if (
      retryCount < MAX_RETRIES &&
      error &&
      typeof error === "object" &&
      "status" in error &&
      error.status === 429
    ) {
      logger.warn(
        `Rate limited for ${leetcodeUsername}, retry ${retryCount + 1}/${MAX_RETRIES} after 5 seconds`
      );
      await sleep(5000);
      return refreshUserData(user, retryCount + 1);
    }
    throw error;
  }
}

function parseSubmissionCalendar(raw: string | SubmissionCalendarMap | null): SubmissionCalendarMap {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as SubmissionCalendarMap;
    } catch (error) {
      logger.warn("Failed to parse submission calendar", {
        error: error instanceof Error ? error.message : String(error),
        raw: raw.substring(0, 100), // Log first 100 chars for debugging
      });
      return {};
    }
  }
  return raw;
}

function computeSolvedCurrentMonth(calendar: SubmissionCalendarMap): number {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-11

  // Get start of current month (timestamp in seconds)
  const monthStart = new Date(currentYear, currentMonth, 1);
  const monthStartSeconds = Math.floor(monthStart.getTime() / 1000);

  let total = 0;
  for (const [timestamp, submissions] of Object.entries(calendar)) {
    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || ts < monthStartSeconds) continue;

    // Check if timestamp is in current month
    const tsDate = new Date(ts * 1000);
    if (tsDate.getFullYear() === currentYear && tsDate.getMonth() === currentMonth) {
      total += submissions;
    }
  }
  return total;
}

function computeCurrentStreak(calendar: SubmissionCalendarMap): number {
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

function buildActiveDaySet(calendar: SubmissionCalendarMap): Set<number> {
  const days = new Set<number>();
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

/**
 * Rebuild the leaderboard cache
 * This is a helper function to avoid circular dependencies
 */
async function rebuildCache(): Promise<void> {
  const {buildSortedLeaderboard} = await import("./utils.js");

  logger.info("Starting leaderboard cache rebuild");

  // 1. Read ALL users from leaderboards collection
  const leaderboardsSnapshot = await db.collection("leaderboards").get();

  // Also get user data for avatar fallback
  const allUsers = await Promise.all(
    leaderboardsSnapshot.docs.map(async (doc) => {
      const data = doc.data();
      // Fetch user document for Google photo fallback
      const userDoc = await db.collection("users").doc(data.uid).get();
      const userData = userDoc.data();

      // Priority for avatar: LeetCode avatar (leaderboard) → LeetCode avatar (user) → Google photo → null
      // Use defensive chaining to handle undefined data
      const avatar = data?.avatar ?? userData?.leetcodeAvatar ?? userData?.photoURL ?? null;

      return {
        uid: data.uid, // Use uid from document data, not document ID
        displayName: data.displayName,
        avatar,
        university: data.university,
        totalSolved: data.totalSolved ?? 0,
        solvedLast30: data.solvedLast30 ?? 0,
        currentStreak: data.currentStreak ?? 0,
        longestStreak: data.longestStreak ?? 0,
        leetcodeProfilePublic: data.leetcodeProfilePublic ?? false,
        username: data.username,
        publicProfile: data.publicProfile ?? false,
        degreeLevel: data.degreeLevel,
        program: data.program,
        graduationYear: data.graduationYear,
      };
    })
  );

  logger.info(`Found ${allUsers.length} users in leaderboards collection`);

  if (allUsers.length === 0) {
    logger.warn("No users found - creating empty cache documents");
  }

  const sortMetrics: ("currentStreak" | "totalSolved" | "solvedLast30" | "longestStreak")[] = [
    "currentStreak",
    "totalSolved",
    "solvedLast30",
    "longestStreak",
  ];

  const cacheWrites: Promise<FirebaseFirestore.WriteResult>[] = [];

  // 2. For each sort metric, build main and public caches
  for (const metric of sortMetrics) {
    // Build main leaderboard (all verified users)
    const mainUsers = buildSortedLeaderboard(allUsers, metric);

    cacheWrites.push(
      db.collection("leaderboardCache").doc(`main-${metric}`).set({
        users: mainUsers,
        lastUpdated: FieldValue.serverTimestamp(),
        totalUsers: mainUsers.length,
      })
    );

    // Build public leaderboard (all users - publicProfile no longer used for filtering)
    const publicUsers = buildSortedLeaderboard(allUsers, metric);

    cacheWrites.push(
      db.collection("leaderboardCache").doc(`public-${metric}`).set({
        users: publicUsers,
        lastUpdated: FieldValue.serverTimestamp(),
        totalUsers: publicUsers.length,
      })
    );
  }

  // Write all cache documents with failure handling
  const results = await Promise.allSettled(cacheWrites);

  const failures = results.filter(r => r.status === "rejected");
  if (failures.length > 0) {
    logger.error(`${failures.length} cache writes failed`, {failures});
    throw new Error(
      `Failed to write ${failures.length}/${results.length} cache documents`
    );
  }

  logger.info(
    `Rebuilt leaderboard cache for ${allUsers.length} users (8 documents created)`
  );
}
