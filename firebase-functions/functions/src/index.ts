import {setGlobalOptions} from "firebase-functions";
import {HttpsError, onCall} from "firebase-functions/v2/https";
import {logger} from "firebase-functions/logger";
import * as admin from "firebase-admin";
import {Timestamp} from "firebase-admin/firestore";

setGlobalOptions({maxInstances: 10});

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

const DEFAULT_API_BASE_URL = "https://leetboard-ccvm.onrender.com";
const API_BASE_URL = (
  process.env.LEETBOARD_API_BASE_URL ??
  process.env.LEETBOARD_API_URL ??
  DEFAULT_API_BASE_URL
).replace(/\/+$/, "");
const API_KEY = process.env.LEETBOARD_API_KEY ?? process.env.LEETBOARD_API_SECRET;

type SubmissionCalendarMap = Record<string, number>;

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
  graduationYear?: number;
  program?: string;
}

interface IngestRequest {
  username?: string;
  year?: number | string;
}

type FetchHeaders = Record<string, string>;
type FetchResponse = Awaited<ReturnType<typeof fetch>>;

export const ingestLeetCodeProfile = onCall<IngestRequest>(
  {region: "us-central1", timeoutSeconds: 60},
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

    assertApiConfig();

    logger.info("Starting Render ingestion", {
      uid: authUid,
      username: linkedUsername,
      year: targetYear,
    });

    const [summary, stats, calendar, badges] = await Promise.all([
      fetchFromRender<RenderProfileSummary>(`${linkedUsername}`),
      fetchFromRender<RenderProfileStats>(`${linkedUsername}/profile`),
      fetchFromRender<RenderCalendarResponse>(
        `${linkedUsername}/calendar?year=${targetYear}`
      ),
      fetchFromRender<RenderBadgesResponse>(`${linkedUsername}/badges`),
    ]);

    const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);
    const solvedLast30 = computeSolvedWithinDays(parsedCalendar, 30);
    const computedCurrentStreak = typeof calendar.streak === "number"
      ? calendar.streak
      : computeCurrentStreak(parsedCalendar);
    const longestStreak = computeLongestStreak(parsedCalendar);
    const now = Timestamp.now();

    const leaderboardDoc = {
      uid: authUid,
      username: linkedUsername,
      displayName: summary.name ?? summary.username ?? linkedUsername,
      avatar: summary.avatar ?? null,
      totalSolved: stats.totalSolved ?? 0,
      solvedLast30,
      currentStreak: computedCurrentStreak,
      longestStreak,
      graduationYear: userData.graduationYear ?? null,
      program: userData.program ?? null,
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
      recentSubmissions: stats.recentSubmissions ?? [],
      lastSyncedAt: now,
      source: "render",
    };

    const userCalendarDoc = {
      uid: authUid,
      username: linkedUsername,
      year: targetYear,
      activeYears: calendar.activeYears ?? [],
      streak: computedCurrentStreak,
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

    const refreshMetaDoc = {
      uid: authUid,
      username: linkedUsername,
      lastManualRefreshAt: now,
      updatedByUid: authUid,
    };

    const batch = db.batch();
    batch.set(db.collection("userProfiles").doc(linkedUsername), userProfileDoc);
    batch.set(
      db.collection("userCalendars").doc(`${linkedUsername}_${targetYear}`),
      userCalendarDoc
    );
    batch.set(db.collection("userBadges").doc(linkedUsername), badgesDoc);
    batch.set(db.collection("leaderboards").doc(linkedUsername), leaderboardDoc);
    batch.set(
      db.collection("refreshMeta").doc(linkedUsername),
      refreshMetaDoc,
      {merge: true}
    );

    await batch.commit();

    logger.info("Render ingestion complete", {
      uid: authUid,
      username: linkedUsername,
      year: targetYear,
    });

    return {
      username: linkedUsername,
      year: targetYear,
      refreshedAt: now.toDate().toISOString(),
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
    logger.error("Render API returned an error", {
      url,
      status: response.status,
      body,
    });
    if (response.status === 404) {
      throw new HttpsError("not-found", "LeetCode username was not found.");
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

function computeSolvedWithinDays(
  calendar: SubmissionCalendarMap,
  days: number
): number {
  if (days <= 0) {
    return 0;
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  const cutoff = nowSeconds - days * 24 * 60 * 60;
  let total = 0;
  for (const [timestamp, submissions] of Object.entries(calendar)) {
    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || ts < cutoff) {
      continue;
    }
    total += submissions;
  }
  return total;
}

function computeCurrentStreak(calendar: SubmissionCalendarMap): number {
  const activeDays = buildActiveDaySet(calendar);
  const todayDay = Math.floor(Date.now() / (24 * 60 * 60 * 1000));
  let streak = 0;
  for (let day = todayDay; activeDays.has(day); day -= 1) {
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

// Test case for generateVerificationCode:
// 1. Call without authentication
//    Expected: HttpsError "unauthenticated"
// 2. Call with empty or missing leetcodeUsername
//    Expected: HttpsError "invalid-argument"
// 3. Call with leetcodeUsername already verified by another user
//    Expected: HttpsError "already-exists"
// 4. Call with valid authentication and new leetcodeUsername
//    Expected: Success, generate code, store in Firestore, return code
// 5. Call with valid authentication and leetcodeUsername user already has
//    Expected: Success, regenerate code, update Firestore, return new code

interface GenerateCodeRequest {
  leetcodeUsername?: string;
}

export const generateVerificationCode = onCall<GenerateCodeRequest>(
  {region: "us-central1", timeoutSeconds: 30},
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    const payload = request.data ?? {};
    const leetcodeUsername = String(payload.leetcodeUsername ?? "").trim();

    if (!leetcodeUsername) {
      throw new HttpsError("invalid-argument", "LeetCode username is required.");
    }

    if (leetcodeUsername.length > 40) {
      throw new HttpsError("invalid-argument", "Username is too long.");
    }

    // Validate username format (alphanumeric, underscore, hyphen only)
    const usernameRegex = /^[a-zA-Z0-9_-]+$/;
    if (!usernameRegex.test(leetcodeUsername)) {
      throw new HttpsError(
        "invalid-argument",
        "Username can only contain letters, numbers, underscores, and hyphens."
      );
    }

    // Verify username exists on LeetCode before generating code
    assertApiConfig();

    try {
      await fetchFromRender<RenderProfileSummary>(`${leetcodeUsername}`);
    } catch (error) {
      logger.warn("LeetCode username not found", {username: leetcodeUsername});
      throw new HttpsError(
        "not-found",
        `LeetCode username "${leetcodeUsername}" does not exist.`
      );
    }

    // Check if username is already taken by another user
    const existingUserQuery = await db
      .collection("users")
      .where("leetcodeUsername", "==", leetcodeUsername)
      .where("leetcodeVerified", "==", true)
      .limit(1)
      .get();

    if (!existingUserQuery.empty) {
      const existingDoc = existingUserQuery.docs[0];
      if (existingDoc.id !== authUid) {
        throw new HttpsError(
          "already-exists",
          "This LeetCode username is already verified by another user."
        );
      }
    }

    // Generate unique verification code using uid prefix
    const code = `LEETBOARD-${authUid.substring(0, 8).toUpperCase()}`;

    // Update user document
    const userDocRef = db.collection("users").doc(authUid);
    await userDocRef.set(
      {
        leetcodeUsername,
        leetcodeVerificationCode: code,
        leetcodeVerified: false,
        updatedAt: Timestamp.now(),
      },
      {merge: true}
    );

    logger.info("Verification code generated", {
      uid: authUid,
      username: leetcodeUsername,
    });

    return {
      code,
      username: leetcodeUsername,
      instructions: "Add this code to your LeetCode profile's 'About Me' section.",
    };
  }
);

// Test case for verifyLeetCodeProfile:
// 1. Call without authentication
//    Expected: HttpsError "unauthenticated"
// 2. Call with user who hasn't generated code yet
//    Expected: HttpsError "failed-precondition"
// 3. Call with valid code but code NOT in LeetCode profile
//    Expected: Success=false with error message
// 4. Call with valid code AND code in LeetCode profile
//    Expected: Success=true, leetcodeVerified set to true

export const verifyLeetCodeProfile = onCall(
  {region: "us-central1", timeoutSeconds: 60},
  async (request) => {
    const authUid = request.auth?.uid;
    if (!authUid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }

    // Get user document
    const userDocRef = db.collection("users").doc(authUid);
    const userSnap = await userDocRef.get();

    if (!userSnap.exists) {
      throw new HttpsError(
        "failed-precondition",
        "User profile is missing in Firestore."
      );
    }

    const userData = userSnap.data();
    const leetcodeUsername = userData?.leetcodeUsername;
    const verificationCode = userData?.leetcodeVerificationCode;

    if (!leetcodeUsername || !verificationCode) {
      throw new HttpsError(
        "failed-precondition",
        "Generate a verification code first."
      );
    }

    // Check if already verified
    if (userData?.leetcodeVerified === true) {
      logger.info("User already verified", {uid: authUid, username: leetcodeUsername});
      return {
        success: true,
        message: "Your LeetCode profile is already verified.",
        alreadyVerified: true,
      };
    }

    assertApiConfig();

    // Fetch LeetCode profile summary to check "about" field
    logger.info("Fetching LeetCode profile for verification", {
      uid: authUid,
      username: leetcodeUsername,
    });

    let profileSummary: RenderProfileSummary;
    try {
      profileSummary = await fetchFromRender<RenderProfileSummary>(`${leetcodeUsername}`);
    } catch (error) {
      logger.error("Failed to fetch LeetCode profile", {uid: authUid, error});
      throw new HttpsError(
        "unavailable",
        "Unable to fetch your LeetCode profile. Please try again."
      );
    }

    // Check if verification code exists in "about" field
    const aboutText = profileSummary.about ?? "";
    const codeExists = aboutText.includes(verificationCode);

    if (!codeExists) {
      logger.warn("Verification code not found in profile", {
        uid: authUid,
        username: leetcodeUsername,
      });
      return {
        success: false,
        error: `Verification code not found in your LeetCode profile. Make sure "${verificationCode}" is in your About Me section.`,
      };
    }

    // Verification successful - update user document
    await userDocRef.update({
      leetcodeVerified: true,
      verifiedAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    logger.info("LeetCode profile verified successfully", {
      uid: authUid,
      username: leetcodeUsername,
    });

    // Trigger initial data sync
    logger.info("Starting initial LeetCode data sync", {
      uid: authUid,
      username: leetcodeUsername,
    });

    try {
      const currentYear = new Date().getUTCFullYear();

      const [summary, stats, calendar, badges] = await Promise.all([
        fetchFromRender<RenderProfileSummary>(`${leetcodeUsername}`),
        fetchFromRender<RenderProfileStats>(`${leetcodeUsername}/profile`),
        fetchFromRender<RenderCalendarResponse>(
          `${leetcodeUsername}/calendar?year=${currentYear}`
        ),
        fetchFromRender<RenderBadgesResponse>(`${leetcodeUsername}/badges`),
      ]);

      const parsedCalendar = parseSubmissionCalendar(calendar.submissionCalendar);
      const solvedLast30 = computeSolvedWithinDays(parsedCalendar, 30);
      const computedCurrentStreak = typeof calendar.streak === "number"
        ? calendar.streak
        : computeCurrentStreak(parsedCalendar);
      const longestStreak = computeLongestStreak(parsedCalendar);
      const now = Timestamp.now();

      const leaderboardDoc = {
        uid: authUid,
        username: leetcodeUsername,
        displayName: summary.name ?? summary.username ?? leetcodeUsername,
        avatar: summary.avatar ?? null,
        totalSolved: stats.totalSolved ?? 0,
        solvedLast30,
        currentStreak: computedCurrentStreak,
        longestStreak,
        graduationYear: userData?.graduationYear ?? null,
        program: userData?.program ?? null,
        lastUpdatedAt: now,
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
        recentSubmissions: stats.recentSubmissions ?? [],
        lastSyncedAt: now,
        source: "render",
      };

      const userCalendarDoc = {
        uid: authUid,
        username: leetcodeUsername,
        year: currentYear,
        activeYears: calendar.activeYears ?? [],
        streak: computedCurrentStreak,
        totalActiveDays: calendar.totalActiveDays ?? 0,
        dccBadges: calendar.dccBadges ?? [],
        submissionCalendar: parsedCalendar,
        lastSyncedAt: now,
      };

      const badgesDoc = {
        uid: authUid,
        username: leetcodeUsername,
        badgesCount: badges.badgesCount ?? 0,
        badges: badges.badges ?? [],
        upcomingBadges: badges.upcomingBadges ?? [],
        activeBadge: badges.activeBadge ?? null,
        lastSyncedAt: now,
      };

      const batch = db.batch();
      batch.set(db.collection("userProfiles").doc(leetcodeUsername), userProfileDoc);
      batch.set(
        db.collection("userCalendars").doc(`${leetcodeUsername}_${currentYear}`),
        userCalendarDoc
      );
      batch.set(db.collection("userBadges").doc(leetcodeUsername), badgesDoc);
      batch.set(db.collection("leaderboards").doc(leetcodeUsername), leaderboardDoc);

      await batch.commit();

      logger.info("Initial data sync completed", {
        uid: authUid,
        username: leetcodeUsername,
      });
    } catch (syncError) {
      logger.error("Initial data sync failed", {
        uid: authUid,
        username: leetcodeUsername,
        error: syncError,
      });
      // Don't throw - verification was successful even if sync fails
      // User can manually refresh later
    }

    return {
      success: true,
      message: "Your LeetCode profile has been verified successfully!",
    };
  }
);
