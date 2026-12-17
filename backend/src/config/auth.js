const JWT_ISSUER = "devnexus-api";
const JWT_AUDIENCE = "devnexus-client";
const DEFAULT_JWT_EXPIRES_IN = "1h";

function getAuthConfig() {
  const secret = process.env.JWT_SECRET;
  const expiresIn = process.env.JWT_EXPIRES_IN || DEFAULT_JWT_EXPIRES_IN;

  if (
    typeof secret !== "string" ||
    secret.includes("<") ||
    secret.includes(">") ||
    Buffer.byteLength(secret, "utf8") < 32
  ) {
    throw new Error(
      "JWT_SECRET must be configured with at least 32 bytes of random data."
    );
  }

  if (
    typeof expiresIn !== "string" ||
    !/^[1-9]\d*(?:s|m|h|d|w)$/.test(expiresIn)
  ) {
    throw new Error(
      "JWT_EXPIRES_IN must be a positive number followed by s, m, h, d, or w."
    );
  }

  return {
    secret,
    expiresIn,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  };
}

module.exports = { getAuthConfig };
