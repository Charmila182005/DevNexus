const readline = require("node:readline");
const { Writable } = require("node:stream");
const mongoose = require("mongoose");
const connectDB = require("../src/config/db");
const User = require("../src/models/User");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function bootstrapError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function validateAdminIdentity(name, email) {
  const normalizedName = typeof name === "string" ? name.trim() : "";
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (normalizedName.length < 2 || normalizedName.length > 80) {
    throw bootstrapError("INVALID_INPUT", "Name must be between 2 and 80 characters.");
  }

  if (normalizedEmail.length > 254 || !EMAIL_PATTERN.test(normalizedEmail)) {
    throw bootstrapError("INVALID_INPUT", "Enter a valid email address.");
  }

  return { name: normalizedName, email: normalizedEmail };
}

function validateBootstrapInput({ name, email, password }) {
  const identity = validateAdminIdentity(name, email);

  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw bootstrapError(
      "INVALID_INPUT",
      "Password must be at least 8 characters and no more than 72 UTF-8 bytes."
    );
  }

  return { ...identity, password };
}

async function createFirstAdmin({ UserModel, name, email, password }) {
  if (!UserModel || typeof UserModel.exists !== "function") {
    throw new TypeError("A User model is required.");
  }

  const account = validateBootstrapInput({ name, email, password });
  const existingAdmin = await UserModel.exists({ role: "Admin" });

  if (existingAdmin) {
    throw bootstrapError("ADMIN_EXISTS", "An Admin account already exists.");
  }

  const admin = new UserModel({
    ...account,
    role: "Admin",
  });
  await admin.save();
  return admin;
}

function askQuestion(interfaceInstance, prompt) {
  return new Promise((resolve) => {
    interfaceInstance.question(prompt, resolve);
  });
}

function askSecret(prompt) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
    return Promise.reject(
      bootstrapError("INTERACTIVE_TERMINAL_REQUIRED", "Password input requires an interactive terminal.")
    );
  }

  const mutedOutput = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
  const interfaceInstance = readline.createInterface({
    input: process.stdin,
    output: mutedOutput,
    terminal: true,
  });

  process.stdout.write(prompt);
  return new Promise((resolve, reject) => {
    interfaceInstance.once("SIGINT", () => {
      interfaceInstance.close();
      process.stdout.write("\n");
      reject(bootstrapError("PROMPT_CANCELLED", "Admin bootstrap cancelled."));
    });

    interfaceInstance.question("", (answer) => {
      interfaceInstance.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

function safeFailureMessage(error) {
  if (error?.code === "ADMIN_EXISTS") return error.message;
  if (error?.code === "INVALID_INPUT") return error.message;
  if (error?.code === "PROMPT_CANCELLED") return error.message;
  if (error?.code === "INTERACTIVE_TERMINAL_REQUIRED") return error.message;
  if (error?.code === 11000) return "An account already uses that email address.";
  if (error?.name === "ValidationError") {
    return "Invalid account details. Check the name, email, and password requirements.";
  }
  if (error?.message?.startsWith("Missing required environment variable:")) {
    return error.message;
  }
  return "Admin bootstrap failed. Check database availability and backend configuration.";
}

async function main() {
  let identityInterface;
  let exitCode = 0;

  try {
    require("dotenv").config({ quiet: true });
    await connectDB();

    if (await User.exists({ role: "Admin" })) {
      throw bootstrapError("ADMIN_EXISTS", "An Admin account already exists.");
    }

    identityInterface = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const name = await askQuestion(identityInterface, "Admin name: ");
    const email = await askQuestion(identityInterface, "Admin email: ");
    validateAdminIdentity(name, email);
    identityInterface.close();
    identityInterface = null;

    const password = await askSecret("Admin password (input hidden): ");
    const confirmation = await askSecret("Confirm password (input hidden): ");

    if (password !== confirmation) {
      throw bootstrapError("INVALID_INPUT", "Passwords do not match.");
    }

    await createFirstAdmin({ UserModel: User, name, email, password });
    console.log("First Admin account created successfully.");
  } catch (error) {
    console.error(safeFailureMessage(error));
    exitCode = 1;
  } finally {
    if (identityInterface) identityInterface.close();
    try {
      await mongoose.disconnect();
    } catch {
      if (exitCode === 0) {
        console.error("Could not close the database connection cleanly.");
        exitCode = 1;
      }
    }
  }

  process.exitCode = exitCode;
}

if (require.main === module) {
  main();
}

module.exports = {
  createFirstAdmin,
  validateAdminIdentity,
  validateBootstrapInput,
};
