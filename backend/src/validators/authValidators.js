const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_ROLES = ["Admin", "Developer", "Tester"];
const USER_LIST_FIELDS = new Set(["page", "limit", "role"]);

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

  if (body.role !== undefined) {
    errors.role = "Role assignment is not available during public registration.";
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

function validateUserProvisioning(req, res, next) {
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

  if (!ALLOWED_ROLES.includes(body.role)) {
    errors.role = "Choose Admin, Developer, or Tester.";
  }

  for (const field of Object.keys(body)) {
    if (!["name", "email", "password", "role"].includes(field)) {
      errors[field] = "This field is not allowed.";
    }
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: "Please correct the account details.",
      errors,
    });
  }

  req.validatedProvisioning = {
    name,
    email: email.toLowerCase(),
    password,
    role: body.role,
  };

  return next();
}

function validateUserListQuery(req, res, next) {
  const errors = {};

  for (const field of Object.keys(req.query)) {
    if (!USER_LIST_FIELDS.has(field)) {
      errors[field] = "This field is not allowed.";
    }
  }

  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit = req.query.limit === undefined ? 10 : Number(req.query.limit);

  if (!Number.isInteger(page) || page < 1) {
    errors.page = "Page must be a positive integer.";
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    errors.limit = "Limit must be between 1 and 100.";
  }
  if (req.query.role !== undefined && !ALLOWED_ROLES.includes(req.query.role)) {
    errors.role = "Choose a supported role.";
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: "Please correct the user list filters.",
      errors,
    });
  }

  req.userListQuery = { page, limit, role: req.query.role };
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

module.exports = {
  validateLogin,
  validateRegister,
  validateUserListQuery,
  validateUserProvisioning,
};
