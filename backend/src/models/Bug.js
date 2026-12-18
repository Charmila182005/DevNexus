const mongoose = require("mongoose")

const BUG_SEVERITIES = ["Critical", "High", "Medium", "Low"]
const BUG_STATUSES = ["Open", "In Progress", "Resolved", "Closed"]

const bugSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      immutable: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, "Bug title is required."],
      trim: true,
      minlength: [3, "Bug title must be at least 3 characters."],
      maxlength: [160, "Bug title cannot exceed 160 characters."],
    },
    description: {
      type: String,
      required: [true, "Bug description is required."],
      trim: true,
      maxlength: [5000, "Bug description cannot exceed 5000 characters."],
    },
    severity: {
      type: String,
      enum: BUG_SEVERITIES,
      default: "Medium",
      required: true,
    },
    status: {
      type: String,
      enum: BUG_STATUSES,
      default: "Open",
      required: true,
    },
    stepsToReproduce: {
      type: String,
      trim: true,
      maxlength: [5000, "Reproduction steps cannot exceed 5000 characters."],
      default: "",
    },
    expectedResult: {
      type: String,
      trim: true,
      maxlength: [2000, "Expected result cannot exceed 2000 characters."],
      default: "",
    },
    actualResult: {
      type: String,
      trim: true,
      maxlength: [2000, "Actual result cannot exceed 2000 characters."],
      default: "",
    },
    environment: {
      type: String,
      trim: true,
      maxlength: [1000, "Environment information cannot exceed 1000 characters."],
      default: "",
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
      index: true,
    },
    reproScore: {
      score: {
        type: Number,
        min: 0,
        max: 100,
        required: true,
      },
      missingFields: {
        type: [String],
        default: [],
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, returnedObject) {
        delete returnedObject.__v
        return returnedObject
      },
    },
    toObject: {
      transform(_document, returnedObject) {
        delete returnedObject.__v
        return returnedObject
      },
    },
  }
)

bugSchema.index({ project: 1, createdAt: -1 })
bugSchema.index({ project: 1, status: 1, severity: 1 })

module.exports = mongoose.models.Bug || mongoose.model("Bug", bugSchema)
