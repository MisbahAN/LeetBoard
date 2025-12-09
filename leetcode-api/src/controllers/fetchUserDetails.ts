import { Response } from 'express';

interface FetchOptions {
  username: string;
  limit?: number;
  year?: number;
}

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

    const result = await response.json();

    if (result.errors) {
      return res.status(400).json(result);
    }

    if (!formatData) {
      return res.json(result.data);
    }

    return res.json(formatData(result.data));
  } catch (error) {
    console.error('Error fetching data from LeetCode:', error);
    return res.status(500).json({ message: 'Unable to reach LeetCode API' });
  }
};

export default fetchUserDetails;
