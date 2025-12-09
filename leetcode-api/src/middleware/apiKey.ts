import { NextFunction, Request, Response } from "express";
import config from "../config";

const API_KEY_HEADER = "x-api-key";

/**
 * Ensures callers present the correct API key in the `x-api-key` header.
 * Responds with 503 if the server is misconfigured (missing secret) and 401
 * for requests with an invalid or missing key.
 */
const requireApiKey = (req: Request, res: Response, next: NextFunction) => {
  if (!config.apiSecret) {
    return res.status(503).json({
      error:
        "LEETBOARD_API_SECRET is not configured on this server instance. Set it before handling traffic.",
    });
  }

  const providedKey = req.header(API_KEY_HEADER);

  if (!providedKey || providedKey !== config.apiSecret) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  return next();
};

export default requireApiKey;
