import {setGlobalOptions} from "firebase-functions";
import {HttpsError, onCall} from "firebase-functions/v2/https";
import {onSchedule} from "firebase-functions/v2/scheduler";
import {logger} from "firebase-functions/logger";
import * as admin from "firebase-admin";
import {getFirestore, FieldValue, Timestamp} from "firebase-admin/firestore";
import {updateLeaderboardCacheForUser} from "./leaderboard/updateLeaderboardCache.js";
import {buildVerificationEmail} from "./emailTemplates.js";

setGlobalOptions({maxInstances: 10});

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = getFirestore();

// Configure Firestore for emulator if running locally
if (process.env.FUNCTIONS_EMULATOR === "true") {
  db.settings({
    host: "127.0.0.1:8080",
    ssl: false,
  });
}

const DEFAULT_API_BASE_URL = "https://leetboard-ccvm.onrender.com";
const API_BASE_URL = (process.env.LEETBOARD_API_BASE_URL ?? DEFAULT_API_BASE_URL)
  .replace(/\/+$/, "");
const API_KEY = process.env.LEETBOARD_API_KEY;

type SubmissionCalendarMap = Record<string, number>;

const SUPPORTED_UNIVERSITIES = [
  { domain: "ualberta.ca", name: "University of Alberta" },
  { domain: "ucalgary.ca", name: "University of Calgary" },
  { domain: "uwaterloo.ca", name: "University of Waterloo" },
  { domain: "mail.utoronto.ca", name: "University of Toronto" },
  { domain: "ubc.ca", name: "University of British Columbia" },
  { domain: "yorku.ca", name: "York University" },
  { domain: "sfu.ca", name: "Simon Fraser University" },
  { domain: "uottawa.ca", name: "University of Ottawa" },
  { domain: "ontariotechu.ca", name: "Ontario Tech University" },
  { domain: "uoit.ca", name: "Ontario Tech University" }, // Legacy domain
  { domain: "torontomu.ca", name: "Toronto Metropolitan University" },
  { domain: "ryerson.ca", name: "Toronto Metropolitan University" }, // Legacy domain
  { domain: "mcgill.ca", name: "McGill University" },
  { domain: "mcmaster.ca", name: "McMaster University" },
];

const SUPPORTED_DOMAINS = SUPPORTED_UNIVERSITIES.map((u) => u.domain);
const LEETBOARD_FROM_EMAIL = "LeetBoard <leetboard.app@gmail.com>";

interface SendVerificationRequest {
  email: string;
}

interface VerifyTokenRequest {
  token: string;
  email: string;
}

interface SaveProfileInfoRequest {
  firstName: string;
  lastName: string;
  degreeLevel: string;
  program: string;
  graduationYear: number;
  leetcodeProfilePublic?: boolean;
}

interface RenderProfileSummary {
  username: string;
  name?: string;
  avatar?: string;
  ranking?: number;
  reputation?: number;
  country?: string;
  company?: string | null;
  school?: string | null;
  about?: string | null;
  gitHub?: string | null;
  twitter?: string | null;
  linkedIN?: string | null;
  website?: string[] | null;
}

interface RenderProfileStats {
  totalSolved?: number;
  totalQuestions?: number;
  easySolved?: number;
  mediumSolved?: number;
  hardSolved?: number;
  ranking?: number;
  reputation?: number;
  totalSubmissions?: Array<Record<string, unknown>>;
  recentSubmissions?: Array<Record<string, unknown>>;
}

interface RenderCalendarResponse {
  activeYears?: number[];
  streak?: number;
  totalActiveDays?: number;
  dccBadges?: Array<Record<string, unknown>>;
  submissionCalendar?: string | SubmissionCalendarMap | null;
}

interface RenderBadgesResponse {
  badgesCount?: number;
  badges?: Array<Record<string, unknown>>;
  upcomingBadges?: Array<Record<string, unknown>>;
  activeBadge?: Record<string, unknown> | null;
}

interface UsersDoc {
  leetcodeUsername?: string;
  leetcodeVerified?: boolean;
  university?: string;
  degreeLevel?: string;
  graduationYear?: number;
  program?: string;
  fullName?: string;
  publicProfile?: boolean; // Read for backwards compat, but don't use for filtering
  leetcodeProfilePublic?: boolean;
}

interface IngestRequest {
  username?: string;
  year?: number | string;
}

interface GenerateCodeRequest {
  leetcodeUsername: string;
}

interface VerifyProfileRequest {
  // No parameters - uses stored username from users/{uid}
}

type FetchHeaders = Record<string, string>;
type FetchResponse = Awaited<ReturnType<typeof fetch>>;

export const ingestLeetCodeProfile = onCall<IngestRequest>(
  {
    region: "us-central1",
    timeoutSeconds: 60,
    secrets: ["LEETBOARD_API_KEY"]
  },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    const payload = request.data ?? {};
    const requestedUsername = String(payload.username ?? "").trim();
    if (!requestedUsername) {
      throw new HttpsError("invalid-argument", "A LeetCode username is required.");
    }
    if (requestedUsername.length > 40) {
      throw new HttpsError("invalid-argument", "Username is too long.");
    }

    const targetYear = resolveYear(payload.year);

    const userDocRef = db.collection("users").doc(authUid);
    const userSnap = await userDocRef.get();
    if (!userSnap.exists) {
      throw new HttpsError(
        "failed-precondition",
        "User profile is missing in Firestore."
      );
    }
    const userData = userSnap.data() as UsersDoc;
    const linkedUsername = String(userData.leetcodeUsername ?? "").trim();
    if (!linkedUsername) {
      throw new HttpsError(
        "failed-precondition",
        "Link a LeetCode username before requesting a refresh."
      );
    }

    if (linkedUsername.toLowerCase() !== requestedUsername.toLowerCase()) {
      throw new HttpsError(
        "permission-denied",
        "You can only refresh your linked LeetCode username."
      );
    }

    // Rate limiting: Check if user has exceeded 5 refreshes per hour
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const refreshMetaRef = db.collection("refreshMeta").doc(linkedUsername);
    const refreshMetaSnap = await refreshMetaRef.get();

    if (refreshMetaSnap.exists) {
      const refreshData = refreshMetaSnap.data();
      const timestamps = refreshData?.refreshTimestamps || [];

      // Filter timestamps to only include those within the last hour
      const recentRefreshes = timestamps.filter((ts: Timestamp) => {
        const tsDate = ts.toDate();
        return tsDate > oneHourAgo;
      });

      if (recentRefreshes.length >= 5) {
        // Calculate when the next refresh will be available
        const oldestRefresh = recentRefreshes[0].toDate();
        const nextAvailable = new Date(oldestRefresh.getTime() + 60 * 60 * 1000);
        const minutesLeft = Math.ceil((nextAvailable.getTime() - now.getTime()) / 60000);

        throw new HttpsError(
          "resource-exhausted",
          `Rate limit reached. Try again in ${minutesLeft} minute${minutesLeft !== 1 ? "s" : ""}.`
        );
      }
    }

    assertApiConfig();

    logger.info("Starting Render ingestion", {
      uid: authUid,
      username: linkedUsername,
      year: targetYear,
    });

    // Add cache-busting timestamp to force fresh data from Render API
    const cacheBuster = Date.now();

    const [summary, stats, calendar, badges] = await Promise.all([
      fetchFromRender<RenderProfileSummary>(`${linkedUsername}?_t=${cacheBuster}`),
      fetchFromRender<RenderProfileStats>(`${linkedUsername}/profile?_t=${cacheBuster}`),
      fetchFromRender<RenderCalendarResponse>(
        `${linkedUsername}/calendar?year=${targetYear}&_t=${cacheBuster}`
      ),
      fetchFromRender<RenderBadgesResponse>(`${linkedUsername}/badges?_t=${cacheBuster}`),
    ]);

    const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);

    // Process recent submissions to deduplicate and filter for accepted only
    const processedSubmissions = getUniqueAcceptedSubmissions(
      stats.recentSubmissions ?? []
    );

    const solvedLast30 = computeSolvedCurrentMonth(processedSubmissions);

    // Always compute from calendar data - API's streak field returns longest streak, not current
    const computedCurrentStreak = computeCurrentStreak(parsedCalendar);

    // Get existing longest streak from leaderboards collection
    const existingLeaderboardDoc = await db.collection("leaderboards").doc(linkedUsername).get();
    const existingLongestStreak = existingLeaderboardDoc.exists
      ? (existingLeaderboardDoc.data()?.longestStreak as number) || 0
      : 0;

    // Year-specific longest streak (for calendar document)
    const yearLongestStreak = computeLongestStreak(parsedCalendar);

    // All-time longest streak is never-decreasing: max of existing and current (for leaderboard)
    const allTimeLongestStreak = Math.max(existingLongestStreak, yearLongestStreak, computedCurrentStreak);

    const leaderboardDoc = {
      uid: authUid,
      username: linkedUsername,
      displayName: userData?.fullName ?? summary.name ?? linkedUsername, // Use users.fullName first
      avatar: summary.avatar ?? null,
      totalSolved: stats.totalSolved ?? 0,
      solvedLast30,
      currentStreak: computedCurrentStreak,
      longestStreak: allTimeLongestStreak,
      university: userData.university ?? null,
      degreeLevel: userData.degreeLevel ?? null,
      graduationYear: userData.graduationYear ?? null,
      program: userData.program ?? null,
      leetcodeProfilePublic: userData.leetcodeProfilePublic ?? false,
      lastUpdatedAt: now,
    };

    const userProfileDoc = {
      uid: authUid,
      username: linkedUsername,
      name: summary.name ?? null,
      avatar: summary.avatar ?? null,
      ranking: stats.ranking ?? summary.ranking ?? null,
      reputation: stats.reputation ?? summary.reputation ?? null,
      country: summary.country ?? null,
      company: summary.company ?? null,
      school: summary.school ?? null,
      about: summary.about ?? null,
      links: {
        gitHub: summary.gitHub ?? null,
        twitter: summary.twitter ?? null,
        linkedIN: summary.linkedIN ?? null,
        website: summary.website ?? [],
      },
      totalSolved: stats.totalSolved ?? 0,
      easySolved: stats.easySolved ?? 0,
      mediumSolved: stats.mediumSolved ?? 0,
      hardSolved: stats.hardSolved ?? 0,
      totalQuestions: stats.totalQuestions ?? 0,
      submissionStats: stats.totalSubmissions ?? [],
      recentSubmissions: processedSubmissions,
      lastSyncedAt: now,
      source: "render",
    };

    const userCalendarDoc = {
      uid: authUid,
      username: linkedUsername,
      year: targetYear,
      activeYears: calendar.activeYears ?? [],
      streak: {
        currentStreak: computedCurrentStreak,
        longestStreak: yearLongestStreak,
      },
      totalActiveDays: calendar.totalActiveDays ?? 0,
      dccBadges: calendar.dccBadges ?? [],
      submissionCalendar: parsedCalendar,
      lastSyncedAt: now,
    };

    const badgesDoc = {
      uid: authUid,
      username: linkedUsername,
      badgesCount: badges.badgesCount ?? 0,
      badges: badges.badges ?? [],
      upcomingBadges: badges.upcomingBadges ?? [],
      activeBadge: badges.activeBadge ?? null,
      lastSyncedAt: now,
    };

    const batch = db.batch();
    batch.set(db.collection("userProfiles").doc(linkedUsername), userProfileDoc);
    batch.set(
      db.collection("userCalendars").doc(`${linkedUsername}_${targetYear}`),
      userCalendarDoc
    );
    batch.set(db.collection("userBadges").doc(linkedUsername), badgesDoc);
    batch.set(db.collection("leaderboards").doc(linkedUsername), leaderboardDoc);

    // Update refreshMeta with new timestamp in the array
    batch.set(
      db.collection("refreshMeta").doc(linkedUsername),
      {
        uid: authUid,
        username: linkedUsername,
        lastManualRefreshAt: FieldValue.serverTimestamp(),
        refreshTimestamps: FieldValue.arrayUnion(Timestamp.now()),
        updatedByUid: authUid,
      },
      {merge: true}
    );

    await batch.commit();

    logger.info("Render ingestion complete", {
      uid: authUid,
      username: linkedUsername,
      year: targetYear,
    });

    // Update leaderboard cache incrementally for instant visibility
    await updateLeaderboardCacheForUser(linkedUsername, leaderboardDoc);

    // Rebuild university standings cache to include updated user
    try {
      const { rebuildUniversityStandingsCacheInternal } =
        await import("./universityStandings/rebuildUniversityStandingsCache.js");
      await rebuildUniversityStandingsCacheInternal();
    } catch (error) {
      logger.error("Failed to rebuild university standings cache", { error });
      // Don't throw - user registration succeeded, cache rebuild is best-effort
    }

    return {
      username: linkedUsername,
      year: targetYear,
      refreshedAt: now.toISOString(),
    };
  }
);

function resolveYear(rawYear: unknown): number {
  if (rawYear === undefined || rawYear === null || rawYear === "") {
    return new Date().getUTCFullYear();
  }
  const parsed = typeof rawYear === "number"
    ? Math.trunc(rawYear)
    : Number.parseInt(String(rawYear), 10);
  if (!Number.isFinite(parsed)) {
    throw new HttpsError("invalid-argument", "Year must be numeric.");
  }
  if (parsed < 2010 || parsed > 2100) {
    throw new HttpsError("invalid-argument", "Year is out of range.");
  }
  return parsed;
}

function assertApiConfig(): void {
  if (!API_BASE_URL) {
    throw new HttpsError("failed-precondition", "Render API URL is not configured.");
  }
  if (!API_KEY) {
    throw new HttpsError("failed-precondition", "Render API key is not configured.");
  }
}

async function fetchFromRender<T>(path: string): Promise<T> {
  const fetchFn = globalThis.fetch;
  if (!fetchFn) {
    throw new HttpsError("internal", "This runtime does not provide fetch().");
  }

  const sanitizedPath = path.startsWith("/") ? path.slice(1) : path;
  const url = `${API_BASE_URL}/${sanitizedPath}`;
  const headers: FetchHeaders = {
    accept: "application/json",
    "x-api-key": API_KEY as string,
  };

  let response: FetchResponse;
  try {
    response = await fetchFn(url, {headers, method: "GET"});
  } catch (error) {
    logger.error("Render API request failed", {url, error});
    throw new HttpsError(
      "unavailable",
      "Unable to reach the Render LeetCode service."
    );
  }

  if (!response.ok) {
    const body = await safeReadBody(response);
    const normalizedBody = body.toLowerCase();
    const isUsernameNotFound = response.status === 404 ||
      (response.status === 400 &&
        (
          normalizedBody.includes("user does not exist") ||
          normalizedBody.includes("leetcode username was not found") ||
          normalizedBody.includes("could not find user")
        ));

    logger.error("Render API returned an error", {
      url,
      status: response.status,
      body,
    });
    if (isUsernameNotFound) {
      throw new HttpsError("not-found", "LeetCode username was not found.");
    }
    if (response.status === 429) {
      throw new HttpsError(
        "resource-exhausted",
        "The LeetCode data source is rate limited. Please try again shortly."
      );
    }
    throw new HttpsError(
      "unavailable",
      "The LeetCode data source is currently unavailable."
    );
  }

  try {
    return (await response.json()) as T;
  } catch (error) {
    logger.error("Failed to parse Render API response", {url, error});
    throw new HttpsError(
      "data-loss",
      "Received malformed data from the LeetCode service."
    );
  }
}

async function safeReadBody(response: FetchResponse): Promise<string> {
  try {
    return await response.text();
  } catch {
    return "";
  }
}

function parseSubmissionCalendar(
  raw: RenderCalendarResponse["submissionCalendar"]
): SubmissionCalendarMap {
  if (!raw) {
    return {};
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as SubmissionCalendarMap;
      return sanitizeCalendarMap(parsed);
    } catch (error) {
      logger.warn("Unable to parse submission calendar string", {error});
      return {};
    }
  }
  return sanitizeCalendarMap(raw);
}

function sanitizeCalendarMap(map: Record<string, unknown>): SubmissionCalendarMap {
  const result: SubmissionCalendarMap = {};
  for (const [key, value] of Object.entries(map)) {
    const timestamp = Number(key);
    const count = Number(value);
    if (Number.isFinite(timestamp) && Number.isFinite(count) && count > 0) {
      result[timestamp.toString()] = count;
    }
  }
  return result;
}

/**
 * Filters submissions to only accepted ones and deduplicates by titleSlug.
 * Keeps the most recent submission for each unique problem.
 */
function getUniqueAcceptedSubmissions(
  submissions: Array<Record<string, unknown>>
): Array<Record<string, unknown>> {
  // Filter for accepted submissions only
  const accepted = submissions.filter(
    (s) => s.statusDisplay === "Accepted"
  );

  // Deduplicate by titleSlug, keeping most recent
  const seen = new Map<string, Record<string, unknown>>();
  for (const sub of accepted) {
    const slug = sub.titleSlug as string;
    if (!slug) continue;

    const existingSub = seen.get(slug);
    const currentTimestamp = Number(sub.timestamp);
    const existingTimestamp = existingSub ? Number(existingSub.timestamp) : 0;

    if (!existingSub || currentTimestamp > existingTimestamp) {
      seen.set(slug, sub);
    }
  }

  // Return sorted by timestamp descending
  return Array.from(seen.values()).sort(
    (a, b) => Number(b.timestamp) - Number(a.timestamp)
  );
}

/**
 * Computes number of unique problems solved in current month from recentSubmissions.
 * This replaces the old calendar-based approach which counted total submissions.
 */
function computeSolvedCurrentMonth(
  recentSubmissions: Array<Record<string, unknown>>
): number {
  // Get current year and month in Pacific Time
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: 'numeric'
  });
  const parts = formatter.formatToParts(now);
  const currentYear = Number(parts.find(p => p.type === 'year')?.value);
  const currentMonth = Number(parts.find(p => p.type === 'month')?.value); // 1-12

  // Filter to accepted submissions in current month (using Pacific Time)
  const uniqueProblemsThisMonth = new Set<string>();

  for (const sub of recentSubmissions) {
    if (sub.statusDisplay !== "Accepted") continue;

    const timestamp = Number(sub.timestamp);
    if (!Number.isFinite(timestamp)) continue;

    // Convert timestamp to Pacific Time date
    const subDate = new Date(timestamp * 1000);
    const subFormatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: 'numeric'
    });
    const subParts = subFormatter.formatToParts(subDate);
    const subYear = Number(subParts.find(p => p.type === 'year')?.value);
    const subMonth = Number(subParts.find(p => p.type === 'month')?.value);

    if (subYear === currentYear && subMonth === currentMonth) {
      const slug = sub.titleSlug as string;
      if (slug) {
        uniqueProblemsThisMonth.add(slug);
      }
    }
  }

  return uniqueProblemsThisMonth.size;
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

function computeLongestStreak(calendar: SubmissionCalendarMap): number {
  const activeDays = Array.from(buildActiveDaySet(calendar)).sort((a, b) => a - b);
  if (activeDays.length === 0) {
    return 0;
  }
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

/**
 * Computes longest streak across ALL years in activeYears array.
 * Fetches calendar data for each year and finds the maximum streak.
 * This ensures longest streak is an all-time record, not just current year.
 */
export async function computeLongestStreakAllTime(
  username: string,
  activeYears: number[]
): Promise<number> {
  if (!activeYears || activeYears.length === 0) {
    return 0;
  }

  const yearStreaks = await Promise.all(
    activeYears.map(async (year) => {
      try {
        const calendar = await fetchFromRender<RenderCalendarResponse>(
          `${username}/calendar?year=${year}`
        );
        const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);
        return computeLongestStreak(parsedCalendar);
      } catch (error) {
        logger.warn(`Failed to fetch calendar for year ${year}`, { username, year, error });
        return 0;
      }
    })
  );

  return Math.max(...yearStreaks, 0);
}

function buildActiveDaySet(calendar: SubmissionCalendarMap): Set<number> {
  const days = new Set<number>();
  for (const [timestamp, submissions] of Object.entries(calendar)) {
    if (submissions <= 0) {
      continue;
    }
    const ts = Number(timestamp);
    if (!Number.isFinite(ts)) {
      continue;
    }
    const dayNumber = Math.floor(ts / (24 * 60 * 60));
    days.add(dayNumber);
  }
  return days;
}

export const sendUniversityEmailVerification = onCall<SendVerificationRequest>(
  { region: "us-central1", timeoutSeconds: 30 },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    const email = String(request.data?.email ?? "").trim().toLowerCase();
    if (!email) {
      throw new HttpsError("invalid-argument", "Email is required.");
    }

    // Validate email length (RFC 5321: max 320 characters)
    if (email.length > 320) {
      throw new HttpsError("invalid-argument", "Email address too long (max 320 characters).");
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new HttpsError("invalid-argument", "Invalid email format.");
    }

    // Extract and validate domain
    const domain = email.split("@")[1];
    if (!SUPPORTED_DOMAINS.includes(domain)) {
      throw new HttpsError(
        "permission-denied",
        "Email domain is not from a supported university."
      );
    }

    // Rate limiting: Check last hour's requests
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    // Check rate limit: 5 requests per hour
    const recentVerifications = await db
      .collection("emailVerifications")
      .where("uid", "==", authUid)
      .where("createdAt", ">", oneHourAgo)
      .get();

    if (recentVerifications.size >= 5) {
      throw new HttpsError(
        "resource-exhausted",
        "Too many verification requests. Please try again in an hour."
      );
    }

    // Generate secure token
    const crypto = await import("crypto");
    const token = crypto.randomBytes(32).toString("hex");

    // Create verification document
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000); // 15 minutes

    const verificationDoc = {
      uid: authUid,
      email,
      token,
      createdAt: FieldValue.serverTimestamp(),
      expiresAt,
      verified: false,
    };

    await db.collection("emailVerifications").add(verificationDoc);

    // Create verification link (use localhost in emulator, production URL otherwise)
    const baseUrl = process.env.FUNCTIONS_EMULATOR === "true"
      ? "http://localhost:5173"
      : "https://leetboard.dev";
    const verificationLink = `${baseUrl}/verify-email?token=${token}&email=${encodeURIComponent(email)}`;

    // Send email via Trigger Email extension
    const emailContent = buildVerificationEmail(verificationLink);
    const mailDoc = {
      to: email,
      message: {
        from: LEETBOARD_FROM_EMAIL,
        replyTo: LEETBOARD_FROM_EMAIL,
        subject: "Claim your LeetBoard leaderboard spot",
        html: emailContent.html,
        text: emailContent.text,
        headers: {
          "List-Unsubscribe": "<https://leetboard.dev>",
          "X-Priority": "1",
          "Importance": "high",
        },
      },
    };

    await db.collection("mail").add(mailDoc);

    logger.info("Verification email sent", { uid: authUid, email });

    return {
      success: true,
      email,
      expiresIn: 15,
    };
  }
);

export const verifyEmailToken = onCall<VerifyTokenRequest>(
  { region: "us-central1", timeoutSeconds: 30 },
  async (request) => {
    const token = String(request.data?.token ?? "").trim();
    const email = String(request.data?.email ?? "").trim().toLowerCase();

    if (!token || !email) {
      throw new HttpsError("invalid-argument", "Token and email are required.");
    }

    // Find verification document by token
    const verificationQuery = await db
      .collection("emailVerifications")
      .where("token", "==", token)
      .where("email", "==", email)
      .limit(1)
      .get();

    if (verificationQuery.empty) {
      throw new HttpsError("not-found", "Invalid verification link.");
    }

    const verificationDoc = verificationQuery.docs[0];
    const verificationData = verificationDoc.data();

    // Get the UID from the verification document
    const uid = verificationData.uid;

    // Check if already verified
    if (verificationData.verified) {
      // Check if user already has verified email
      const userDoc = await db.collection("users").doc(uid).get();
      const userData = userDoc.data();

      if (userData?.emailVerified) {
        return {
          success: true,
          alreadyVerified: true,
          email,
        };
      }
    }

    // Check expiry
    const now = new Date();
    const expiresAtDate = verificationData.expiresAt.toDate ? verificationData.expiresAt.toDate() : new Date(verificationData.expiresAt);
    if (expiresAtDate.getTime() < now.getTime()) {
      throw new HttpsError("deadline-exceeded", "Verification link has expired.");
    }

    // Extract university name from email domain
    const domain = email.split("@")[1];
    const university = SUPPORTED_UNIVERSITIES.find((u) => u.domain === domain);
    if (!university) {
      throw new HttpsError("internal", "Could not determine university from email domain.");
    }

    // Use a transaction to ensure atomicity - token deletion and user update happen together
    try {
      await db.runTransaction(async (transaction) => {
        // Re-verify token exists within transaction to prevent race conditions
        const verificationDocInTx = await transaction.get(verificationDoc.ref);

        if (!verificationDocInTx.exists) {
          throw new HttpsError("not-found", "Verification token not found or already used.");
        }

        const tokenDataInTx = verificationDocInTx.data();

        if (!tokenDataInTx) {
          throw new HttpsError("not-found", "Verification token data not found.");
        }

        // Check expiry again within transaction
        if (tokenDataInTx.expiresAt) {
          const expiresAtTime = tokenDataInTx.expiresAt.toDate ? tokenDataInTx.expiresAt.toDate() : new Date(tokenDataInTx.expiresAt);
          if (expiresAtTime.getTime() < new Date().getTime()) {
            throw new HttpsError("deadline-exceeded", "Verification token has expired.");
          }
        }

        // Update user document within transaction
        transaction.update(db.collection("users").doc(uid), {
          universityEmail: email,
          university: university.name,
          emailVerified: true,
          updatedAt: FieldValue.serverTimestamp(),
        });

        // Delete verification token in same transaction - atomically with updates
        transaction.delete(verificationDoc.ref);
      });
    } catch (error) {
      // If it's already an HttpsError, re-throw it
      if (error instanceof HttpsError) {
        throw error;
      }
      logger.error("Transaction failed during email verification", { error });
      throw new HttpsError("internal", "Failed to verify email. Please try again.");
    }

    logger.info("Email verified", { uid, email });

    return {
      success: true,
      email,
    };
  }
);

/**
 * Save user profile information and mark onboarding as complete
 */
export const saveProfileInfo = onCall<SaveProfileInfoRequest>(
  { region: "us-central1", timeoutSeconds: 30 },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    // Validate required fields
    const { firstName, lastName, degreeLevel, program, graduationYear, leetcodeProfilePublic } = request.data;

    if (!firstName || !lastName || !degreeLevel || !program || !graduationYear) {
      throw new HttpsError(
        "invalid-argument",
        "All profile fields are required: firstName, lastName, degreeLevel, program, graduationYear"
      );
    }

    // Validate field types and values
    if (typeof firstName !== "string" || firstName.trim().length === 0) {
      throw new HttpsError("invalid-argument", "First name must be a non-empty string.");
    }

    if (typeof lastName !== "string" || lastName.trim().length === 0) {
      throw new HttpsError("invalid-argument", "Last name must be a non-empty string.");
    }

    if (typeof degreeLevel !== "string" || !["bachelors", "masters", "phd", "other"].includes(degreeLevel)) {
      throw new HttpsError("invalid-argument", "Invalid degree level.");
    }

    if (typeof program !== "string" || program.trim().length === 0) {
      throw new HttpsError("invalid-argument", "Program must be a non-empty string.");
    }

    if (typeof graduationYear !== "number" || graduationYear < 2000 || graduationYear > 2100) {
      throw new HttpsError("invalid-argument", "Graduation year must be a valid year.");
    }

    // Verify user has completed email verification
    const userDoc = await db.collection("users").doc(authUid).get();
    if (!userDoc.exists) {
      throw new HttpsError("not-found", "User not found.");
    }

    const userData = userDoc.data();
    if (!userData?.emailVerified || !userData?.universityEmail) {
      throw new HttpsError(
        "failed-precondition",
        "You must verify your university email before completing your profile."
      );
    }

    // Save profile info and mark onboarding as complete
    const fullName = `${firstName.trim()} ${lastName.trim()}`;

    const updates: Record<string, unknown> = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      fullName,
      degreeLevel,
      program: program.trim(),
      graduationYear,
      // onboardingComplete will be set when LeetCode verification completes
      updatedAt: FieldValue.serverTimestamp(),
    };

    // Add leetcodeProfilePublic setting if provided
    if (leetcodeProfilePublic !== undefined) {
      updates.leetcodeProfilePublic = leetcodeProfilePublic;
    }

    await db.collection("users").doc(authUid).update(updates);

    logger.info("Profile info saved", { uid: authUid, fullName });

    return {
      success: true,
    };
  }
);

/**
 * Generate a random 8-character alphanumeric code (uppercase)
 */
function generateRandomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Exclude confusing chars (0, O, I, 1, L)
  let code = "";
  const crypto = require("crypto");
  const randomBytes = crypto.randomBytes(8);

  for (let i = 0; i < 8; i++) {
    const randomIndex = randomBytes[i] % chars.length;
    code += chars[randomIndex];
  }

  return code;
}

/**
 * Validate LeetCode username format
 */
function isValidLeetCodeUsername(username: string): boolean {
  // LeetCode usernames: alphanumeric, hyphens, underscores, 1-40 characters
  const regex = /^[a-zA-Z0-9_-]{1,40}$/;
  return regex.test(username);
}

/**
 * Check if verification code exists in text (case-insensitive)
 */
function containsCodeCaseInsensitive(text: string | null | undefined, code: string): boolean {
  if (!text || !code) {
    return false;
  }
  return text.toLowerCase().includes(code.toLowerCase());
}

/**
 * Cloud Function: Generate a unique verification code for LeetCode profile
 * User must add this code to their LeetCode profile to verify ownership
 */
export const generateLeetCodeVerificationCode = onCall<GenerateCodeRequest>(
  {
    region: "us-central1",
    timeoutSeconds: 30,
    secrets: ["LEETBOARD_API_KEY"]
  },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    const leetcodeUsername = String(request.data?.leetcodeUsername ?? "").trim();

    // Validate username
    if (!leetcodeUsername) {
      throw new HttpsError("invalid-argument", "LeetCode username is required.");
    }

    if (!isValidLeetCodeUsername(leetcodeUsername)) {
      throw new HttpsError(
        "invalid-argument",
        "Invalid LeetCode username format. Must be 1-40 characters (alphanumeric, hyphens, underscores)."
      );
    }

    // Rate limiting: max 50 code generation requests per 24 hours (increased for testing)
    const now = new Date();
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const recentCodes = await db
      .collection("leetcodeVerifications")
      .where("uid", "==", authUid)
      .where("createdAt", ">", twentyFourHoursAgo)
      .get();

    if (recentCodes.size >= 50) {
      throw new HttpsError(
        "resource-exhausted",
        "Too many code generation requests. Please try again in 24 hours."
      );
    }

    // Delete any existing unverified codes for this user and username
    // This ensures users can regenerate a new code if they lost the previous one
    const existingUnverifiedCodes = await db
      .collection("leetcodeVerifications")
      .where("uid", "==", authUid)
      .where("leetcodeUsername", "==", leetcodeUsername)
      .where("verified", "==", false)
      .limit(10)
      .get();

    const deletePromises = existingUnverifiedCodes.docs.map((doc) => doc.ref.delete());
    await Promise.all(deletePromises);

    if (deletePromises.length > 0) {
      logger.info("Deleted old unverified codes before generating new one", {
        uid: authUid,
        username: leetcodeUsername,
        count: deletePromises.length,
      });
    }

    // Generate unique code (retry on collision)
    let verificationCode: string;
    let isUnique = false;
    let attempts = 0;
    const maxAttempts = 10;

    while (!isUnique && attempts < maxAttempts) {
      verificationCode = generateRandomCode();

      // Check if code already exists
      const existingCode = await db
        .collection("leetcodeVerifications")
        .where("code", "==", verificationCode)
        .limit(1)
        .get();

      if (existingCode.empty) {
        isUnique = true;
      }
      attempts++;
    }

    if (!isUnique) {
      throw new HttpsError(
        "internal",
        "Failed to generate unique code. Please try again."
      );
    }

    // Create verification code document
    const verificationDoc = {
      uid: authUid,
      leetcodeUsername,
      code: verificationCode!,
      createdAt: FieldValue.serverTimestamp(),
      expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000), // 48-hour expiration
      verified: false,
    };

    await db.collection("leetcodeVerifications").doc(verificationCode!).set(verificationDoc);

    // Update user document with leetcodeUsername and set leetcodeVerified to false
    await db.collection("users").doc(authUid).update({
      leetcodeUsername,
      leetcodeVerified: false,
      updatedAt: FieldValue.serverTimestamp(),
    });

    logger.info("LeetCode verification code generated", {
      uid: authUid,
      username: leetcodeUsername,
    });

    return {
      success: true,
      verificationCode: verificationCode!,
      instructionsUrl: "https://leetcode.com/profile/",
    };
  }
);

/**
 * Cloud Function: Verify LeetCode profile ownership and sync all data
 * Checks if user added verification code to their LeetCode profile
 * If found, fetches all LeetCode data and stores in Firestore
 */
export const verifyLeetCodeProfile = onCall<VerifyProfileRequest>(
  {
    region: "us-central1",
    timeoutSeconds: 60,
    secrets: ["LEETBOARD_API_KEY"]
  },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    // Get user document to retrieve stored leetcodeUsername
    const userDocRef = db.collection("users").doc(authUid);
    const userSnap = await userDocRef.get();

    if (!userSnap.exists) {
      throw new HttpsError("not-found", "User profile not found.");
    }

    const userData = userSnap.data() as UsersDoc;
    const leetcodeUsername = String(userData.leetcodeUsername ?? "").trim();

    if (!leetcodeUsername) {
      throw new HttpsError(
        "failed-precondition",
        "No LeetCode username found. Please generate a verification code first."
      );
    }

    // Check if already verified
    if (userData.leetcodeVerified) {
      throw new HttpsError(
        "already-exists",
        "LeetCode profile is already verified."
      );
    }

    // Rate limiting: max 10 verification attempts per hour
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    const recentAttempts = await db
      .collection("leetcodeVerificationAttempts")
      .where("uid", "==", authUid)
      .where("attemptedAt", ">", oneHourAgo)
      .get();

    if (recentAttempts.size >= 10) {
      throw new HttpsError(
        "resource-exhausted",
        "Too many verification attempts. Please try again in an hour."
      );
    }

    // Log this verification attempt
    await db.collection("leetcodeVerificationAttempts").add({
      uid: authUid,
      username: leetcodeUsername,
      attemptedAt: FieldValue.serverTimestamp(),
    });

    // Get the verification code document for this user
    const verificationQuery = await db
      .collection("leetcodeVerifications")
      .where("uid", "==", authUid)
      .where("leetcodeUsername", "==", leetcodeUsername)
      .where("verified", "==", false)
      .limit(1)
      .get();

    if (verificationQuery.empty) {
      throw new HttpsError(
        "not-found",
        "No pending verification code found. Please generate a new code."
      );
    }

    const verificationDoc = verificationQuery.docs[0];
    const verificationData = verificationDoc.data();
    const verificationCode = verificationData.code;

    // Check if verification code has expired
    if (verificationData.expiresAt) {
      const expiresAtTime = verificationData.expiresAt.toMillis?.() || verificationData.expiresAt.getTime?.() || 0;
      if (Date.now() > expiresAtTime) {
        throw new HttpsError(
          "deadline-exceeded",
          "Your verification code has expired. Please generate a new code."
        );
      }
    }

    // Ensure API config is set
    assertApiConfig();

    // Fetch LeetCode profile to check for verification code
    logger.info("Fetching LeetCode profile for verification", {
      uid: authUid,
      username: leetcodeUsername,
    });

    let summary: RenderProfileSummary;
    try {
      // Add cache-busting timestamp to force fresh data during verification
      const cacheBuster = Date.now();
      summary = await fetchFromRender<RenderProfileSummary>(`${leetcodeUsername}?_t=${cacheBuster}`);
    } catch (error) {
      logger.error("Failed to fetch LeetCode profile during verification", {
        uid: authUid,
        username: leetcodeUsername,
        error,
      });
      throw error;
    }

    // Check if verification code exists in profile.about (case-insensitive)
    const aboutText = summary.about ?? "";
    if (!containsCodeCaseInsensitive(aboutText, verificationCode)) {
      throw new HttpsError(
        "not-found",
        `Verification code not found in your LeetCode profile. Please add "${verificationCode}" to your About section and try again.`
      );
    }

    // Code found! Now fetch all LeetCode data in parallel
    logger.info("Verification code found, fetching all LeetCode data", {
      uid: authUid,
      username: leetcodeUsername,
    });

    const currentYear = new Date().getUTCFullYear();

    const [stats, calendar, badges] = await Promise.all([
      fetchFromRender<RenderProfileStats>(`${leetcodeUsername}/profile`),
      fetchFromRender<RenderCalendarResponse>(
        `${leetcodeUsername}/calendar?year=${currentYear}`
      ),
      fetchFromRender<RenderBadgesResponse>(`${leetcodeUsername}/badges`),
    ]);

    // Parse and compute calendar stats
    const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);

    // Process recent submissions to deduplicate and filter for accepted only
    const processedSubmissions = getUniqueAcceptedSubmissions(
      stats.recentSubmissions ?? []
    );
    const solvedLast30 = computeSolvedCurrentMonth(processedSubmissions);

    // Always compute from calendar data - API's streak field returns longest streak, not current
    const computedCurrentStreak = computeCurrentStreak(parsedCalendar);

    // Compute longest streak across ALL years for all-time record (for leaderboard)
    const allTimeLongestStreak = await computeLongestStreakAllTime(
      leetcodeUsername,
      calendar.activeYears ?? [currentYear]
    );

    // Year-specific longest streak (for calendar document)
    const yearLongestStreak = computeLongestStreak(parsedCalendar);

    // Build Firestore documents
    const syncedAt = new Date();

    const leaderboardDoc = {
      uid: authUid,
      username: leetcodeUsername,
      displayName: userData?.fullName ?? summary.name ?? leetcodeUsername, // Use users.fullName first
      avatar: summary.avatar ?? null,
      totalSolved: stats.totalSolved ?? 0,
      solvedLast30,
      currentStreak: computedCurrentStreak,
      longestStreak: allTimeLongestStreak,
      university: userData.university ?? null,
      degreeLevel: userData.degreeLevel ?? null,
      graduationYear: userData.graduationYear ?? null,
      program: userData.program ?? null,
      leetcodeProfilePublic: userData.leetcodeProfilePublic ?? false,
      lastUpdatedAt: syncedAt,
    };

    const userProfileDoc = {
      uid: authUid,
      username: leetcodeUsername,
      name: summary.name ?? null,
      avatar: summary.avatar ?? null,
      ranking: stats.ranking ?? summary.ranking ?? null,
      reputation: stats.reputation ?? summary.reputation ?? null,
      country: summary.country ?? null,
      company: summary.company ?? null,
      school: summary.school ?? null,
      about: summary.about ?? null,
      links: {
        gitHub: summary.gitHub ?? null,
        twitter: summary.twitter ?? null,
        linkedIN: summary.linkedIN ?? null,
        website: summary.website ?? [],
      },
      totalSolved: stats.totalSolved ?? 0,
      easySolved: stats.easySolved ?? 0,
      mediumSolved: stats.mediumSolved ?? 0,
      hardSolved: stats.hardSolved ?? 0,
      totalQuestions: stats.totalQuestions ?? 0,
      submissionStats: stats.totalSubmissions ?? [],
      recentSubmissions: processedSubmissions,
      lastSyncedAt: syncedAt,
      source: "render",
    };

    const userCalendarDoc = {
      uid: authUid,
      username: leetcodeUsername,
      year: currentYear,
      activeYears: calendar.activeYears ?? [],
      streak: {
        currentStreak: computedCurrentStreak,
        longestStreak: yearLongestStreak,
      },
      totalActiveDays: calendar.totalActiveDays ?? 0,
      dccBadges: calendar.dccBadges ?? [],
      submissionCalendar: parsedCalendar,
      lastSyncedAt: syncedAt,
    };

    const badgesDoc = {
      uid: authUid,
      username: leetcodeUsername,
      badgesCount: badges.badgesCount ?? 0,
      badges: badges.badges ?? [],
      upcomingBadges: badges.upcomingBadges ?? [],
      activeBadge: badges.activeBadge ?? null,
      lastSyncedAt: syncedAt,
    };

    // Write all documents in a batch
    const batch = db.batch();

    // Write to leaderboards, userProfiles, userCalendars, userBadges
    batch.set(db.collection("leaderboards").doc(leetcodeUsername), leaderboardDoc);
    batch.set(db.collection("userProfiles").doc(leetcodeUsername), userProfileDoc);
    batch.set(
      db.collection("userCalendars").doc(`${leetcodeUsername}_${currentYear}`),
      userCalendarDoc
    );
    batch.set(db.collection("userBadges").doc(leetcodeUsername), badgesDoc);

    // Import calendar documents for all other active years
    const activeYears = calendar.activeYears ?? [];
    const otherYears = activeYears.filter((year: number) => year !== currentYear);

    if (otherYears.length > 0) {
      logger.info("Importing calendars for previous years", {
        uid: authUid,
        username: leetcodeUsername,
        otherYears,
      });

      // Fetch calendars for all other years in parallel
      const otherYearCalendars = await Promise.all(
        otherYears.map(async (year: number) => {
          try {
            const yearCalendar = await fetchFromRender<RenderCalendarResponse>(
              `${leetcodeUsername}/calendar?year=${year}`
            );
            return {year, calendar: yearCalendar};
          } catch (error) {
            logger.warn("Failed to fetch calendar for previous year", {
              username: leetcodeUsername,
              year,
              error,
            });
            return null;
          }
        })
      );

      // Create calendar documents for each successfully fetched year
      for (const result of otherYearCalendars) {
        if (!result) continue;

        const {year, calendar: yearCalendar} = result;
        const yearParsedCalendar = parseSubmissionCalendar(yearCalendar.submissionCalendar);
        const yearSpecificStreak = computeLongestStreak(yearParsedCalendar);

        // For previous years, current streak should be 0 since they're not the current year
        const yearCalendarDoc = {
          uid: authUid,
          username: leetcodeUsername,
          year: year,
          activeYears: calendar.activeYears ?? [],
          streak: {
            currentStreak: 0, // Previous years don't have current streak
            longestStreak: yearSpecificStreak,
          },
          totalActiveDays: yearCalendar.totalActiveDays ?? 0,
          dccBadges: yearCalendar.dccBadges ?? [],
          submissionCalendar: yearParsedCalendar,
          lastSyncedAt: syncedAt,
        };

        batch.set(
          db.collection("userCalendars").doc(`${leetcodeUsername}_${year}`),
          yearCalendarDoc
        );
      }
    }

    // Update users/{uid}: set leetcodeVerified to true and save avatar
    batch.update(userDocRef, {
      leetcodeVerified: true,
      leetcodeAvatar: summary.avatar ?? null,
      onboardingComplete: true,
      updatedAt: FieldValue.serverTimestamp(),
    });

    // Delete the verification code document (cleanup)
    batch.delete(verificationDoc.ref);

    // Commit batch with comprehensive error handling
    try {
      await batch.commit();
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes("RESOURCE_EXHAUSTED")) {
          throw new HttpsError("resource-exhausted", "Database quota exceeded. Please try again later.");
        } else if (error.message.includes("PERMISSION_DENIED")) {
          throw new HttpsError("permission-denied", "Unable to verify profile at this time.");
        } else if (error.message.includes("ABORTED")) {
          throw new HttpsError("aborted", "Verification process interrupted. Please try again.");
        }
      }
      logger.error("Batch commit failed during profile verification", { error });
      throw new HttpsError("internal", "Failed to complete verification. Please try again.");
    }

    logger.info("LeetCode profile verified and data synced", {
      uid: authUid,
      username: leetcodeUsername,
      totalSolved: stats.totalSolved ?? 0,
    });

    // Update leaderboard cache incrementally for instant visibility
    await updateLeaderboardCacheForUser(leetcodeUsername, leaderboardDoc);

    // Rebuild university standings cache to include newly verified user
    try {
      const { rebuildUniversityStandingsCacheInternal } =
        await import("./universityStandings/rebuildUniversityStandingsCache.js");
      await rebuildUniversityStandingsCacheInternal();
    } catch (error) {
      logger.error("Failed to rebuild university standings cache", { error });
      // Don't throw - user registration succeeded, cache rebuild is best-effort
    }

    return {
      verified: true,
      username: leetcodeUsername,
      lastSyncedAt: syncedAt.toISOString(),
    };
  }
);

/**
 * Scheduled function: Syncs all verified users' LeetCode profiles every hour
 * Runs at the top of every hour (e.g., 1:00, 2:00, 3:00, etc.)
 */
export const scheduledSyncAllUsers = onSchedule(
  {
    schedule: "0 * * * *", // Run at minute 0 of every hour
    timeZone: "UTC",
    region: "us-central1",
    timeoutSeconds: 540, // 9 minutes max (Cloud Scheduler has 10min limit)
    secrets: ["LEETBOARD_API_KEY"],
  },
  async (event) => {
    logger.info("Starting scheduled sync for all verified users");

    assertApiConfig();

    // Get all users who have verified LeetCode accounts
    const usersSnapshot = await db
      .collection("users")
      .where("leetcodeVerified", "==", true)
      .get();

    if (usersSnapshot.empty) {
      logger.info("No verified users found to sync");
      return;
    }

    logger.info(`Found ${usersSnapshot.size} verified users to sync`);

    const currentYear = new Date().getUTCFullYear();
    const syncPromises: Array<Promise<void>> = [];

    for (const userDoc of usersSnapshot.docs) {
      const userData = userDoc.data() as UsersDoc;
      const username = userData.leetcodeUsername;

      if (!username) {
        logger.warn("User has leetcodeVerified=true but no username", {
          uid: userDoc.id,
        });
        continue;
      }

      // Create a promise for each user sync (but don't rate limit - this is auto-sync)
      syncPromises.push(
        syncUserProfile(userDoc.id, username, currentYear)
          .catch((error) => {
            logger.error("Failed to sync user profile", {
              uid: userDoc.id,
              username,
              error: error.message,
            });
          })
      );
    }

    // Execute all syncs in parallel
    await Promise.all(syncPromises);

    logger.info(`Scheduled sync complete. Synced ${syncPromises.length} users`);
  }
);

/**
 * Helper function to sync a single user's profile
 * Used by both manual refresh and scheduled sync
 */
async function syncUserProfile(
  uid: string,
  username: string,
  year: number
): Promise<void> {
  logger.info("Syncing user profile", {uid, username, year});

  // Add cache-busting timestamp to force fresh data from Render API
  const cacheBuster = Date.now();

  const [summary, stats, calendar, badges] = await Promise.all([
    fetchFromRender<RenderProfileSummary>(`${username}?_t=${cacheBuster}`),
    fetchFromRender<RenderProfileStats>(`${username}/profile?_t=${cacheBuster}`),
    fetchFromRender<RenderCalendarResponse>(`${username}/calendar?year=${year}&_t=${cacheBuster}`),
    fetchFromRender<RenderBadgesResponse>(`${username}/badges?_t=${cacheBuster}`),
  ]);

  const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);

  // Process recent submissions to deduplicate and filter for accepted only
  const processedSubmissions = getUniqueAcceptedSubmissions(
    stats.recentSubmissions ?? []
  );
  const solvedLast30 = computeSolvedCurrentMonth(processedSubmissions);

  // Always compute from calendar data - API's streak field returns longest streak, not current
  const computedCurrentStreak = computeCurrentStreak(parsedCalendar);

  // Get existing longest streak from leaderboards collection
  const existingLeaderboardDoc = await db.collection("leaderboards").doc(username).get();
  const existingLongestStreak = existingLeaderboardDoc.exists
    ? (existingLeaderboardDoc.data()?.longestStreak as number) || 0
    : 0;

  // Year-specific longest streak (for calendar document)
  const yearLongestStreak = computeLongestStreak(parsedCalendar);

  // All-time longest streak is never-decreasing: max of existing and current (for leaderboard)
  const allTimeLongestStreak = Math.max(existingLongestStreak, yearLongestStreak, computedCurrentStreak);
  const now = new Date();

  // Get user data for leaderboard fields
  const userDocRef = db.collection("users").doc(uid);
  const userSnap = await userDocRef.get();
  const userData = (userSnap.exists ? userSnap.data() : {}) as UsersDoc;

  const leaderboardDoc = {
    uid,
    username,
    displayName: summary.name ?? summary.username ?? username,
    avatar: summary.avatar ?? null,
    totalSolved: stats.totalSolved ?? 0,
    solvedLast30,
    currentStreak: computedCurrentStreak,
    longestStreak: allTimeLongestStreak,
    university: userData.university ?? null,
    degreeLevel: userData.degreeLevel ?? null,
    graduationYear: userData.graduationYear ?? null,
    program: userData.program ?? null,
    leetcodeProfilePublic: userData.leetcodeProfilePublic ?? false,
    lastUpdatedAt: now,
  };

  const userProfileDoc = {
    uid,
    username,
    name: summary.name ?? null,
    avatar: summary.avatar ?? null,
    ranking: stats.ranking ?? summary.ranking ?? null,
    reputation: stats.reputation ?? summary.reputation ?? null,
    country: summary.country ?? null,
    company: summary.company ?? null,
    school: summary.school ?? null,
    about: summary.about ?? null,
    links: {
      gitHub: summary.gitHub ?? null,
      twitter: summary.twitter ?? null,
      linkedIN: summary.linkedIN ?? null,
      website: summary.website ?? [],
    },
    totalSolved: stats.totalSolved ?? 0,
    easySolved: stats.easySolved ?? 0,
    mediumSolved: stats.mediumSolved ?? 0,
    hardSolved: stats.hardSolved ?? 0,
    totalQuestions: stats.totalQuestions ?? 0,
    submissionStats: stats.totalSubmissions ?? [],
    recentSubmissions: processedSubmissions,
    lastSyncedAt: now,
    source: "render",
  };

  const userCalendarDoc = {
    uid,
    username,
    year,
    activeYears: calendar.activeYears ?? [],
    streak: {
      currentStreak: computedCurrentStreak,
      longestStreak: yearLongestStreak,
    },
    totalActiveDays: calendar.totalActiveDays ?? 0,
    dccBadges: calendar.dccBadges ?? [],
    submissionCalendar: parsedCalendar,
    lastSyncedAt: now,
  };

  const badgesDoc = {
    uid,
    username,
    badgesCount: badges.badgesCount ?? 0,
    badges: badges.badges ?? [],
    upcomingBadges: badges.upcomingBadges ?? [],
    activeBadge: badges.activeBadge ?? null,
    lastSyncedAt: now,
  };

  const batch = db.batch();
  batch.set(db.collection("userProfiles").doc(username), userProfileDoc);
  batch.set(
    db.collection("userCalendars").doc(`${username}_${year}`),
    userCalendarDoc
  );
  batch.set(db.collection("userBadges").doc(username), badgesDoc);
  batch.set(db.collection("leaderboards").doc(username), leaderboardDoc);

  // Update refreshMeta with last auto-sync timestamp (but don't add to refreshTimestamps array)
  batch.set(
    db.collection("refreshMeta").doc(username),
    {
      uid,
      username,
      lastAutoSyncAt: FieldValue.serverTimestamp(),
    },
    {merge: true}
  );

  await batch.commit();

  logger.info("User profile sync complete", {uid, username, year});
}

/**
 * Get dashboard data for the authenticated user
 * Returns profile, calendar, and badges data
 */
export const getDashboardData = onCall<{year?: number}>(
  {
    region: "us-central1",
    timeoutSeconds: 10,
  },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    // Get user's LeetCode username
    const userDoc = await db.collection("users").doc(authUid).get();
    if (!userDoc.exists) {
      throw new HttpsError("not-found", "User profile not found.");
    }

    const userData = userDoc.data() as UsersDoc;
    const username = userData.leetcodeUsername;

    if (!username) {
      // User hasn't linked LeetCode yet - return empty data
      return {
        profile: null,
        calendar: null,
        badges: null,
      };
    }

    const year = request.data?.year || new Date().getUTCFullYear();

    // Fetch all data in parallel
    const [profileSnap, calendarSnap, badgesSnap, leaderboardSnap] = await Promise.all([
      db.collection("userProfiles").doc(username).get(),
      db.collection("userCalendars").doc(`${username}_${year}`).get(),
      db.collection("userBadges").doc(username).get(),
      db.collection("leaderboards").doc(username).get(),
    ]);

    return {
      profile: profileSnap.exists ? profileSnap.data() : null,
      calendar: calendarSnap.exists ? calendarSnap.data() : null,
      badges: badgesSnap.exists ? badgesSnap.data() : null,
      leaderboard: leaderboardSnap.exists ? leaderboardSnap.data() : null,
    };
  }
);

interface UpdateProfileInfoRequest {
  firstName: string;
  lastName: string;
  degreeLevel: string;
  program: string;
  graduationYear: number;
}

interface UpdateUserSettingsRequest {
  leetcodeProfilePublic?: boolean;
}

/**
 * Update user visibility settings (can be changed anytime after onboarding)
 */
export const updateUserSettings = onCall<UpdateUserSettingsRequest>(
  { region: "us-central1", timeoutSeconds: 30 },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    // Extract settings (at least one must be provided)
    const { leetcodeProfilePublic } = request.data;

    if (leetcodeProfilePublic === undefined) {
      throw new HttpsError(
        "invalid-argument",
        "At least one setting must be provided."
      );
    }

    // Build update object with only provided fields
    const updates: Record<string, unknown> = {
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (leetcodeProfilePublic !== undefined) {
      if (typeof leetcodeProfilePublic !== "boolean") {
        throw new HttpsError("invalid-argument", "leetcodeProfilePublic must be a boolean.");
      }
      updates.leetcodeProfilePublic = leetcodeProfilePublic;
    }

    // Update user document
    await db.collection("users").doc(authUid).update(updates);

    // If leetcodeProfilePublic changed, also update leaderboards collection
    if (leetcodeProfilePublic !== undefined) {
      const userDoc = await db.collection("users").doc(authUid).get();
      const userData = userDoc.data();

      if (userData?.leetcodeUsername) {
        const leaderboardUpdates: Record<string, unknown> = {
          lastUpdatedAt: FieldValue.serverTimestamp(),
        };

        if (leetcodeProfilePublic !== undefined) {
          leaderboardUpdates.leetcodeProfilePublic = leetcodeProfilePublic;
        }

        await db
          .collection("leaderboards")
          .doc(userData.leetcodeUsername)
          .update(leaderboardUpdates);

        // Rebuild cache to reflect changes immediately
        const { rebuildLeaderboardCacheInternal } = await import("./leaderboard/rebuildLeaderboardCache.js");
        await rebuildLeaderboardCacheInternal();
      }
    }

    logger.info("User settings updated", {
      uid: authUid,
      leetcodeProfilePublic,
    });

    return {
      success: true,
      leetcodeProfilePublic,
    };
  }
);

/**
 * Update user profile information (can be changed anytime after onboarding)
 */
export const updateProfileInfo = onCall<UpdateProfileInfoRequest>(
  { region: "us-central1", timeoutSeconds: 30 },
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    const { firstName, lastName, degreeLevel, program, graduationYear } = request.data;

    // Validate required fields
    if (!firstName?.trim() || !lastName?.trim() || !degreeLevel || !program?.trim() || !graduationYear) {
      throw new HttpsError(
        "invalid-argument",
        "All profile fields are required."
      );
    }

    // Validate graduation year
    const currentYear = new Date().getFullYear();
    if (graduationYear < currentYear || graduationYear > currentYear + 10) {
      throw new HttpsError(
        "invalid-argument",
        "Graduation year must be between current year and 10 years from now."
      );
    }

    // Validate degree level
    const validDegreeLevels = ["bachelors", "masters", "phd", "other"];
    if (!validDegreeLevels.includes(degreeLevel)) {
      throw new HttpsError(
        "invalid-argument",
        "Invalid degree level."
      );
    }

    const fullName = `${firstName.trim()} ${lastName.trim()}`;

    // Update user document
    await db.collection("users").doc(authUid).update({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      fullName,
      degreeLevel,
      program: program.trim(),
      graduationYear,
      updatedAt: FieldValue.serverTimestamp(),
    });

    logger.info("Profile info updated", {
      uid: authUid,
      fullName,
    });

    return {
      success: true,
    };
  }
);

/**
 * Helper: Delete all Firestore documents for a user
 * SECURITY: Only deletes documents that belong to the specified uid
 * Uses transactions to ensure atomic user document deletion with verification
 */
async function deleteUserFirestoreData(
  uid: string,
  leetcodeUsername?: string
): Promise<void> {
  const batches: FirebaseFirestore.WriteBatch[] = [];
  let currentBatch = db.batch();
  let operationCount = 0;
  const MAX_BATCH_OPS = 500;

  // Helper to manage batch operations (Firestore limit: 500 ops/batch)
  const addToBatch = (operation: () => void) => {
    if (operationCount >= MAX_BATCH_OPS) {
      batches.push(currentBatch);
      currentBatch = db.batch();
      operationCount = 0;
    }
    operation();
    operationCount++;
  };

  // 1. Use transaction to atomically mark user as deleted before removing documents
  // This prevents concurrent operations from interfering with deletion
  await db.runTransaction(async (transaction) => {
    const userDocRef = db.collection("users").doc(uid);
    const userSnap = await transaction.get(userDocRef);
    if (userSnap.exists) {
      // Mark as deleted to prevent concurrent operations
      transaction.update(userDocRef, {
        deletionInProgress: true,
        deletionStartedAt: new Date(),
      });
    }
  });

  logger.info("Marked user for deletion", {uid});

  // 2. Delete main user document
  addToBatch(() => currentBatch.delete(db.collection("users").doc(uid)));
  logger.info("Queued deletion: users document", {uid});

  // If user has linked LeetCode, delete LeetCode-related documents
  if (leetcodeUsername) {
    // 2. Delete leaderboard entry
    addToBatch(() => currentBatch.delete(db.collection("leaderboards").doc(leetcodeUsername)));
    logger.info("Queued deletion: leaderboard", {username: leetcodeUsername});

    // 3. Delete user profile
    addToBatch(() => currentBatch.delete(db.collection("userProfiles").doc(leetcodeUsername)));
    logger.info("Queued deletion: userProfile", {username: leetcodeUsername});

    // 4. Delete user badges
    addToBatch(() => currentBatch.delete(db.collection("userBadges").doc(leetcodeUsername)));
    logger.info("Queued deletion: userBadges", {username: leetcodeUsername});

    // 5. Delete refresh metadata
    addToBatch(() => currentBatch.delete(db.collection("refreshMeta").doc(leetcodeUsername)));
    logger.info("Queued deletion: refreshMeta", {username: leetcodeUsername});

    // 6. Delete all calendar documents (query by username)
    const calendarDocs = await db
      .collection("userCalendars")
      .where("username", "==", leetcodeUsername)
      .get();

    calendarDocs.forEach((doc) => {
      const data = doc.data();
      // Double-check this document belongs to this user
      if (data.uid === uid) {
        addToBatch(() => currentBatch.delete(doc.ref));
        logger.info("Queued deletion: userCalendar", {docId: doc.id});
      }
    });
  }

  // 7. Delete email verifications (query by uid)
  const emailVerifications = await db
    .collection("emailVerifications")
    .where("uid", "==", uid)
    .get();

  emailVerifications.forEach((doc) => {
    addToBatch(() => currentBatch.delete(doc.ref));
    logger.info("Queued deletion: emailVerification", {docId: doc.id});
  });

  // 8. Delete LeetCode verifications (query by uid)
  const leetcodeVerifications = await db
    .collection("leetcodeVerifications")
    .where("uid", "==", uid)
    .get();

  leetcodeVerifications.forEach((doc) => {
    addToBatch(() => currentBatch.delete(doc.ref));
    logger.info("Queued deletion: leetcodeVerification", {docId: doc.id});
  });

  // 9. Delete LeetCode verification attempts (query by uid)
  const verificationAttempts = await db
    .collection("leetcodeVerificationAttempts")
    .where("uid", "==", uid)
    .get();

  verificationAttempts.forEach((doc) => {
    addToBatch(() => currentBatch.delete(doc.ref));
    logger.info("Queued deletion: verificationAttempt", {docId: doc.id});
  });

  // Add final batch if it has operations
  if (operationCount > 0) {
    batches.push(currentBatch);
  }

  // Commit all batches sequentially
  for (let i = 0; i < batches.length; i++) {
    await batches[i].commit();
    logger.info(`Committed batch ${i + 1}/${batches.length}`, {uid});
  }

  logger.info("All Firestore data deleted", {uid, batchCount: batches.length});

  // Rebuild leaderboard caches to remove deleted user's data
  logger.info("Rebuilding leaderboard caches to remove deleted user", {uid});
  try {
    const { rebuildLeaderboardCacheInternal } =
      await import("./leaderboard/rebuildLeaderboardCache.js");
    await rebuildLeaderboardCacheInternal();

    const { rebuildUniversityStandingsCacheInternal } =
      await import("./universityStandings/rebuildUniversityStandingsCache.js");
    await rebuildUniversityStandingsCacheInternal();

    logger.info("Caches rebuilt after account deletion", {uid});
  } catch (error) {
    logger.error("Failed to rebuild caches after deletion", {uid, error});
    // Don't throw - deletion succeeded, cache rebuild is best-effort
  }
}

/**
 * Delete user account and all associated data
 * SECURITY: Only deletes data belonging to the authenticated user
 */
export const deleteAccount = onCall(
  {region: "us-central1", timeoutSeconds: 60},
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    logger.info("Starting account deletion", {uid: authUid});

    // Step 1: Get user document to retrieve leetcodeUsername
    const userDocRef = db.collection("users").doc(authUid);
    const userSnap = await userDocRef.get();

    if (!userSnap.exists) {
      throw new HttpsError("not-found", "User profile not found.");
    }

    const userData = userSnap.data() as UsersDoc;
    const leetcodeUsername = userData?.leetcodeUsername;

    logger.info("User data retrieved", {uid: authUid, username: leetcodeUsername});

    // Step 2: Delete all Firestore documents
    await deleteUserFirestoreData(authUid, leetcodeUsername);

    // Step 3: Delete Firebase Auth account
    try {
      await admin.auth().deleteUser(authUid);
      logger.info("Firebase Auth user deleted", {uid: authUid});
    } catch (error) {
      logger.error("Failed to delete Firebase Auth user", {uid: authUid, error});
      throw new HttpsError("internal", "Failed to delete authentication account.");
    }

    logger.info("Account deletion complete", {uid: authUid});

    return {
      success: true,
      deletedAt: new Date().toISOString(),
    };
  }
);

export {rebuildLeaderboardCache} from "./leaderboard/rebuildLeaderboardCache";
export {refreshLeaderboardData} from "./leaderboard/refreshLeaderboardData";
export {onUserProfileUpdate} from "./leaderboard/onUserProfileUpdate";
export {rebuildUniversityStandingsCache} from "./universityStandings/rebuildUniversityStandingsCache";
