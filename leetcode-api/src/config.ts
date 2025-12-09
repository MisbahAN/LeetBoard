const config = {
  port: process.env.PORT || 3000,
  apiSecret: process.env.LEETBOARD_API_SECRET,
};

if (!config.apiSecret) {
  console.warn(
    "[LeetBoard API] Missing LEETBOARD_API_SECRET. Requests will be rejected until it is set."
  );
}

export default config;
