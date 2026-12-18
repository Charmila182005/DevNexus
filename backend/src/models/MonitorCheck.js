const mongoose = require("mongoose")

const monitorCheckSchema = new mongoose.Schema(
  {
    endpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MonitoredEndpoint",
      required: true,
      index: true,
    },
    statusCode: {
      type: Number,
      min: 100,
      max: 599,
      default: null,
    },
    responseTime: {
      type: Number,
      min: 0,
      required: true,
    },
    success: {
      type: Boolean,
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
      default: null,
    },
    checkedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: false }
)

monitorCheckSchema.index({ endpoint: 1, checkedAt: -1 })

module.exports =
  mongoose.models.MonitorCheck || mongoose.model("MonitorCheck", monitorCheckSchema)
