const mongoose = require("mongoose")

const monitoredEndpointSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
    },
    method: {
      type: String,
      enum: ["GET", "POST", "PUT", "DELETE", "PATCH"],
      default: "GET",
      required: true,
    },
    expectedStatus: {
      type: Number,
      min: 100,
      max: 599,
      default: 200,
      required: true,
    },
    timeout: {
      type: Number,
      min: 1000,
      max: 10000,
      default: 5000,
      required: true,
    },
    intervalMinutes: {
      type: Number,
      min: 5,
      max: 1440,
      default: 5,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      immutable: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
      index: true,
    },
    lastCheckAt: {
      type: Date,
      default: null,
    },
    lastManualCheckAt: {
      type: Date,
      default: null,
    },
    lastCheckStartedAt: {
      type: Date,
      default: null,
    },
    lastSuccess: {
      type: Boolean,
      default: null,
    },
    nextCheckAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  { timestamps: true }
)

monitoredEndpointSchema.index({ owner: 1, createdAt: -1 })
monitoredEndpointSchema.index({ isActive: 1, deletedAt: 1, nextCheckAt: 1 })

module.exports =
  mongoose.models.MonitoredEndpoint ||
  mongoose.model("MonitoredEndpoint", monitoredEndpointSchema)
