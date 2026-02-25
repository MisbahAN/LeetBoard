import { Response } from 'express';

interface FetchOptions {
  username: string;
  limit?: number;
  year?: number;
}

interface GraphQLErrorPayload {
  message?: unknown;
}

interface GraphQLResult<T> {
  data?: T;
  errors?: GraphQLErrorPayload[];
}

const USER_NOT_FOUND_PATTERN = /user\s+does\s+not\s+exist|not\s+found|could\s+not\s+find/i;

const extractErrorMessages = (errors: GraphQLErrorPayload[]): string[] => {
  return errors
    .map((error) => (typeof error.message === 'string' ? error.message : ''))
    .filter(Boolean);
};

const hasNullMatchedUser = <T>(data: T): boolean => {
  if (!data || typeof data !== 'object') {
    return false;
  }

  const payload = data as Record<string, unknown>;
  return Object.prototype.hasOwnProperty.call(payload, 'matchedUser') &&
    (payload.matchedUser === null || payload.matchedUser === undefined);
};

const fetchUserDetails = async <T, U>(
  options: FetchOptions,
  res: Response,
  query: string,
  formatData?: (data: T) => U,
) => {
  try {
    const response = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Referer: 'https://leetcode.com',
      },
      body: JSON.stringify({
        query,
        variables: {
          username: options.username,
          limit: options.limit,
          year: options.year,
        },
      }),
    });

    let result: GraphQLResult<T>;
    try {
      result = (await response.json()) as GraphQLResult<T>;
    } catch (parseError) {
      console.error('LeetCode API returned non-JSON response:', parseError);
      return res.status(502).json({ message: 'Invalid response from LeetCode API' });
    }

    if (!response.ok) {
      console.error('LeetCode API HTTP error:', {
        status: response.status,
        username: options.username,
      });
      return res
        .status(response.status === 404 ? 404 : 502)
        .json({ message: response.status === 404 ? 'LeetCode username was not found.' : 'LeetCode API request failed' });
    }

    if (Array.isArray(result.errors) && result.errors.length > 0) {
      const messages = extractErrorMessages(result.errors);
      const isNotFound = messages.some((message) => USER_NOT_FOUND_PATTERN.test(message));

      if (isNotFound) {
        return res.status(404).json({ message: 'LeetCode username was not found.' });
      }

      console.error('LeetCode GraphQL errors:', {
        username: options.username,
        messages,
      });
      return res.status(502).json({ message: 'LeetCode API query failed' });
    }

    if (!result.data) {
      console.error('LeetCode API response missing data:', { username: options.username });
      return res.status(502).json({ message: 'LeetCode API response missing data' });
    }

    if (hasNullMatchedUser(result.data)) {
      return res.status(404).json({ message: 'LeetCode username was not found.' });
    }

    if (!formatData) {
      return res.json(result.data);
    }

    try {
      return res.json(formatData(result.data));
    } catch (formatError) {
      console.error('Error formatting LeetCode API data:', {
        username: options.username,
        error: formatError,
      });
      return res.status(502).json({ message: 'Unexpected LeetCode API response shape' });
    }
  } catch (error) {
    console.error('Error fetching data from LeetCode:', error);
    return res.status(503).json({ message: 'Unable to reach LeetCode API' });
  }
};

export default fetchUserDetails;
