const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

const ROLES = ["Admin", "Developer", "Tester"];
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required."],
      trim: true,
      minlength: [2, "Name must be at least 2 characters."],
      maxlength: [80, "Name cannot exceed 80 characters."],
    },
    email: {
      type: String,
      required: [true, "Email is required."],
      trim: true,
      lowercase: true,
      maxlength: [254, "Email cannot exceed 254 characters."],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address."],
      unique: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ROLES,
      default: "Developer",
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, returnedObject) {
        delete returnedObject.passwordHash;
        delete returnedObject.__v;
        return returnedObject;
      },
    },
    toObject: {
      transform(_document, returnedObject) {
        delete returnedObject.passwordHash;
        delete returnedObject.__v;
        return returnedObject;
      },
    },
  }
);

userSchema.virtual("password")
  .set(function setPassword(password) {
    this._password = password;
  });

userSchema.pre("validate", async function validatePassword() {
  if (this.isNew && !this._password) {
    this.invalidate("password", "Password is required.");
    return;
  }

  if (this._password) {
    const passwordBytes = Buffer.byteLength(this._password, "utf8");

    if (this._password.length < MIN_PASSWORD_LENGTH) {
      this.invalidate(
        "password",
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
      );
    } else if (passwordBytes > MAX_PASSWORD_BYTES) {
      this.invalidate(
        "password",
        `Password must not exceed ${MAX_PASSWORD_BYTES} UTF-8 bytes.`
      );
    } else {
      this.passwordHash = await bcrypt.hash(this._password, 12);
      this._password = undefined;
    }
  }
});

userSchema.methods.comparePassword = function comparePassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

module.exports =
  mongoose.models.User || mongoose.model("User", userSchema);
