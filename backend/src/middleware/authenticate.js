const jwt = require("jsonwebtoken");
const { getAuthConfig } = require("../config/auth");
const User = require("../models/User");

async function authenticate(req, res, next) {
  const authorization = req.get("authorization");
  const match =
    typeof authorization === "string" &&
    authorization.match(/^Bearer\s+([^\s]+)$/i);

  if (!match) {
    return res.status(401).json({
      success: false,
      message: "A valid Bearer token is required.",
    });
  }

  try {
    const config = getAuthConfig();
    const payload = jwt.verify(match[1], config.secret, {
      algorithms: ["HS256"],
      audience: config.audience,
      issuer: config.issuer,
    });

    if (
      !payload ||
      typeof payload.sub !== "string" ||
      typeof payload.role !== "string"
    ) {
      return res.status(401).json({
        success: false,
        message: "The authentication token is invalid or expired.",
      });
    }

    const user = await User.findById(payload.sub);

    if (!user || user.role !== payload.role) {
      return res.status(401).json({
        success: false,
        message: "The authentication token is invalid or expired.",
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.TokenExpiredError ||
      error instanceof jwt.NotBeforeError
    ) {
      return res.status(401).json({
        success: false,
        message: "The authentication token is invalid or expired.",
      });
    }

    return next(error);
  }
}

module.exports = authenticate;
