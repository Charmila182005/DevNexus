const Incident = require("../models/Incident")
const { canTransition } = require("../utils/incidentState")

function incidentFilter(user) {
  return user.role === "Admin" ? {} : { owner: user._id }
}

function populateIncident(query) {
  return query
    .populate("endpoint", "name method url isActive")
    .populate("project", "name status")
    .populate("reporter", "name email role")
    .populate("acknowledgedBy", "name email role")
}

async function listIncidents(req, res, next) {
  try {
    const { page, limit } = req.pagination
    const filter = incidentFilter(req.user)
    const [incidents, total] = await Promise.all([
      populateIncident(
        Incident.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      ).lean(),
      Incident.countDocuments(filter),
    ])
    return res.status(200).json({
      success: true,
      data: {
        incidents,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    })
  } catch (error) {
    return next(error)
  }
}

async function getIncident(req, res, next) {
  try {
    const incident = await populateIncident(
      Incident.findOne({
        _id: req.params.incidentId,
        ...incidentFilter(req.user),
      })
    )
    if (!incident) {
      return res.status(404).json({ success: false, message: "Incident not found." })
    }
    return res.status(200).json({ success: true, data: { incident } })
  } catch (error) {
    return next(error)
  }
}

async function updateIncident(req, res, next) {
  try {
    const incident = await Incident.findOne({
      _id: req.params.incidentId,
      ...incidentFilter(req.user),
    })
    if (!incident) {
      return res.status(404).json({ success: false, message: "Incident not found." })
    }

    const nextStatus = req.validatedIncident.status
    if (!canTransition(incident.status, nextStatus)) {
      return res.status(409).json({
        success: false,
        message: "This incident can no longer be acknowledged or resolved.",
      })
    }

    incident.status = nextStatus
    if (nextStatus === "In Progress") {
      incident.acknowledgedBy = req.user._id
      incident.acknowledgedAt = new Date()
    }
    if (nextStatus === "Resolved") incident.resolvedAt = new Date()
    await incident.save()
    const updated = await populateIncident(Incident.findById(incident._id))

    return res.status(200).json({
      success: true,
      message: nextStatus === "Resolved" ? "Incident resolved." : "Incident acknowledged.",
      data: { incident: updated },
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  getIncident,
  incidentFilter,
  listIncidents,
  updateIncident,
}
