const mongoose = require("mongoose");

const PROJECT_STATUSES = [
  "Planning",
  "Active",
  "On hold",
  "Completed",
  "Archived",
];
const PROJECT_PRIORITIES = ["Low", "Medium", "High", "Critical"];

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Project name is required."],
      trim: true,
      minlength: [2, "Project name must be at least 2 characters."],
      maxlength: [120, "Project name cannot exceed 120 characters."],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, "Project description cannot exceed 2000 characters."],
      default: "",
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: "Planning",
      required: true,
    },
    priority: {
      type: String,
      enum: PROJECT_PRIORITIES,
      default: "Medium",
      required: true,
    },
    startDate: {
      type: Date,
      default: null,
    },
    targetDate: {
      type: Date,
      default: null,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
      index: true,
    },
    members: {
      type: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      }],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, returnedObject) {
        delete returnedObject.__v;
        return returnedObject;
      },
    },
    toObject: {
      transform(_document, returnedObject) {
        delete returnedObject.__v;
        return returnedObject;
      },
    },
  }
);

projectSchema.index({ owner: 1, createdAt: -1 });

projectSchema.pre("validate", function validateDates() {
  if (
    this.startDate &&
    this.targetDate &&
    this.targetDate < this.startDate
  ) {
    this.invalidate("targetDate", "Target date cannot be before start date.");
  }
});

module.exports =
  mongoose.models.Project || mongoose.model("Project", projectSchema);
