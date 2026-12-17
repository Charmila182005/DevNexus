const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_SIGNUP_ROLES = ["Developer", "Tester"];

function validateObjectBody(body) {
  return body && typeof body === "object" && !Array.isArray(body);
}

function validateRegister(req, res, next) {
  const { body } = req;

  if (!validateObjectBody(body)) {
    return res.status(400).json({
      success: false,
      message: "Request body must be a JSON object.",
    });
  }

  const errors = {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (name.length < 2 || name.length > 80) {
    errors.name = "Name must be between 2 and 80 characters.";
  }

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    errors.password = "Password must be at least 8 characters and no more than 72 UTF-8 bytes.";
  }

  if (
    body.role !== undefined &&
    !ALLOWED_SIGNUP_ROLES.includes(body.role)
  ) {
    errors.role = "Public registration supports Developer or Tester roles only.";
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: "Please correct the registration details.",
      errors,
    });
  }

  req.validatedBody = {
    name,
    email: email.toLowerCase(),
    password,
    role: body.role || "Developer",
  };

  return next();
}

function validateLogin(req, res, next) {
  const { body } = req;

  if (!validateObjectBody(body)) {
    return res.status(400).json({
      success: false,
      message: "Request body must be a JSON object.",
    });
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const errors = {};

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (password.length === 0 || Buffer.byteLength(password, "utf8") > 72) {
    errors.password = "Password is required and must not exceed 72 UTF-8 bytes.";
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: "Please correct the login details.",
      errors,
    });
  }

  req.validatedBody = { email: email.toLowerCase(), password };
  return next();
}

module.exports = { validateLogin, validateRegister };
