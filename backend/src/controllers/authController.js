const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { getAuthConfig } = require("../config/auth");
const User = require("../models/User");
const USER_ROLES = ["Admin", "Developer", "Tester"];

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function createToken(user) {
  const config = getAuthConfig();

  return jwt.sign(
    { role: user.role },
    config.secret,
    {
      algorithm: "HS256",
      audience: config.audience,
      expiresIn: config.expiresIn,
      issuer: config.issuer,
      subject: user.id,
    }
  );
}

async function register(req, res, next) {
  try {
    const { name, email, password, role } = req.validatedBody;
    const user = new User({ name, email, password, role });

    await user.save();

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      data: {
        user: publicUser(user),
        token: createToken(user),
      },
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    if (error && error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Please provide valid account details.",
      });
    }

    return next(error);
  }
}

async function provisionUser(req, res, next) {
  try {
    const user = new User(req.validatedProvisioning);
    await user.save();

    return res.status(201).json({
      success: true,
      message: "Account provisioned successfully.",
      data: { user: publicUser(user) },
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    if (error && error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Please provide valid account details.",
      });
    }

    return next(error);
  }
}

async function listUsers(req, res, next) {
  try {
    const { page, limit, role } = req.userListQuery;
    const filter = role ? { role } : {};
    const [users, total, roleCounts] = await Promise.all([
      User.find(filter)
        .select("name email role createdAt")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
      Promise.all(
        USER_ROLES.map(async (userRole) => [
          userRole,
          await User.countDocuments({ role: userRole }),
        ])
      ),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        users,
        roleCounts: Object.fromEntries(roleCounts),
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.validatedBody;
    const user = await User.findOne({ email }).select("+passwordHash");

    if (!user) {
      await bcrypt.hash(password, 12);
      return res.status(401).json({
        success: false,
        message: "Email or password is incorrect.",
      });
    }

    const passwordMatches = await user.comparePassword(password);

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Email or password is incorrect.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Signed in successfully.",
      data: {
        user: publicUser(user),
        token: createToken(user),
      },
    });
  } catch (error) {
    return next(error);
  }
}

function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    data: { user: publicUser(req.user) },
  });
}

module.exports = { getCurrentUser, listUsers, login, provisionUser, register };
