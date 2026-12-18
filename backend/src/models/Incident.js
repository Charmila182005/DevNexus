const mongoose = require("mongoose")

const incidentSchema = new mongoose.Schema(
  {
    endpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MonitoredEndpoint",
      required: true,
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    status: {
      type: String,
      enum: ["Open", "In Progress", "Resolved", "Closed"],
      default: "Open",
      required: true,
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      default: "High",
      required: true,
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    failureReason: {
      type: String,
      enum: [
        "destination_blocked",
        "dns_failure",
        "timeout",
        "connection_failure",
        "response_too_large",
        "redirect_blocked",
        "unexpected_status",
      ],
      required: true,
    },
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
    recoveredAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
)

incidentSchema.index(
  { endpoint: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["Open", "In Progress"] } },
  }
)
incidentSchema.index({ project: 1, createdAt: -1 })

module.exports = mongoose.models.Incident || mongoose.model("Incident", incidentSchema)
