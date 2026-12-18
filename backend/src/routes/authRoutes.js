const express = require("express");
const { rateLimit } = require("express-rate-limit");
const {
  getCurrentUser,
  listUsers,
  login,
  provisionUser,
  register,
} = require("../controllers/authController");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const { authenticatedApiRateLimit } = require("../middleware/apiRateLimits");
const {
  validateLogin,
  validateRegister,
  validateUserListQuery,
  validateUserProvisioning,
} = require("../validators/authValidators");

const router = express.Router();
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts. Please try again later.",
  },
});

router.post("/register", authRateLimit, validateRegister, register);
router.post("/login", authRateLimit, validateLogin, login);
router.get("/me", authenticate, authenticatedApiRateLimit, getCurrentUser);
router.get(
  "/users",
  authenticate,
  authenticatedApiRateLimit,
  authorizeRoles("Admin"),
  validateUserListQuery,
  listUsers
);
router.post(
  "/users",
  authRateLimit,
  authenticate,
  authenticatedApiRateLimit,
  authorizeRoles("Admin"),
  validateUserProvisioning,
  provisionUser
);

module.exports = router;
