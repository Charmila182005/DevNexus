const mongoose = require("mongoose");

const TASK_STATUSES = ["Open", "In Progress", "Review", "Completed"];
const TASK_PRIORITIES = ["Low", "Medium", "High", "Critical"];

const taskSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      immutable: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, "Task title is required."],
      trim: true,
      minlength: [3, "Task title must be at least 3 characters."],
      maxlength: [160, "Task title cannot exceed 160 characters."],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, "Task description cannot exceed 2000 characters."],
      default: "",
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: "Medium",
      required: true,
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: "Open",
      required: true,
    },
    dueDate: {
      type: Date,
      default: null,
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

taskSchema.index({ project: 1, createdAt: -1 });
taskSchema.index({ project: 1, status: 1, createdAt: -1 });

module.exports = mongoose.models.Task || mongoose.model("Task", taskSchema);
