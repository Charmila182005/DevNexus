
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const authRoutes = require("./routes/authRoutes");

const app = express();
const configuredOrigins = process.env.CLIENT_URL || "http://localhost:5173";
const allowedOrigins = configuredOrigins.split(",").map((origin) => {
  const trimmedOrigin = origin.trim();
  let parsedOrigin;

  try {
    parsedOrigin = new URL(trimmedOrigin);
  } catch {
    throw new Error(
      "CLIENT_URL must contain comma-separated HTTP(S) origins without paths."
    );
  }

  if (
    !["http:", "https:"].includes(parsedOrigin.protocol) ||
    parsedOrigin.origin !== trimmedOrigin
  ) {
    throw new Error(
      "CLIENT_URL must contain comma-separated HTTP(S) origins without paths."
    );
  }

  return parsedOrigin.origin;
});

if (allowedOrigins.length === 0) {
  throw new Error(
    "CLIENT_URL must contain comma-separated HTTP(S) origins without paths."
  );
}

// Security middleware
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      const error = new Error("Origin is not allowed by CORS.");
      error.status = 403;
      return callback(error);
    },
    credentials: true,
  })
);

// Request parsing
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb", parameterLimit: 100 }));

// Request logging
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use("/api", limiter);

// Health check route
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "DevNexus API is running",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);

// Not found handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global error handler
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode =
    Number.isInteger(err.status) && err.status >= 400 && err.status <= 599
      ? err.status
      : Number.isInteger(err.statusCode) &&
          err.statusCode >= 400 &&
          err.statusCode <= 599
        ? err.statusCode
        : 500;

  if (statusCode >= 500) {
    console.error(`Request failed (${err.name || "Error"}).`);
  }

  const messages = {
    400: "Invalid request.",
    403: "Origin is not allowed.",
    413: "Request body is too large.",
  };

  res.status(statusCode).json({
    success: false,
    message: messages[statusCode] || "Internal server error.",
  });
});

module.exports = app;
 