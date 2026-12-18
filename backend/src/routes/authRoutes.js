const express = require("express");
const rateLimit = require("express-rate-limit");
const {
  getCurrentUser,
  login,
  register,
} = require("../controllers/authController");
const authenticate = require("../middleware/authenticate");
const {
  validateLogin,
  validateRegister,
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
router.get("/me", authenticate, getCurrentUser);

module.exports = router;
