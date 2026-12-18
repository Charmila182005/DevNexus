const { rateLimit } = require("express-rate-limit");

const WINDOW_MS = 15 * 60 * 1000;
const REQUEST_LIMIT = 100;

const apiFailureRateLimit = rateLimit({
  windowMs: WINDOW_MS,
  limit: REQUEST_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
});

function getAuthenticatedUserRateLimitKey(req) {
  return String(req.user._id);
}

const authenticatedApiRateLimit = rateLimit({
  windowMs: WINDOW_MS,
  limit: REQUEST_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getAuthenticatedUserRateLimitKey,
});

const healthRateLimit = rateLimit({
  windowMs: WINDOW_MS,
  limit: REQUEST_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  apiFailureRateLimit,
  authenticatedApiRateLimit,
  getAuthenticatedUserRateLimitKey,
  healthRateLimit,
};
