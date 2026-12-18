const MonitoredEndpoint = require("../models/MonitoredEndpoint")
const Project = require("../models/Project")
const {
  getCheckStats,
  getLatestCheck,
  listChecks,
  monitorEndpoint,
} = require("../services/apiMonitor")

function endpointAccessFilter(user) {
  return user.role === "Admin" ? {} : { owner: user._id }
}

async function findAccessibleProject(projectId, user) {
  return Project.findOne({
    _id: projectId,
    ...(user.role === "Admin" ? {} : { owner: user._id }),
  }).select("_id owner")
}

function endpointQuery(monitorId, user) {
  return {
    _id: monitorId,
    deletedAt: null,
    ...endpointAccessFilter(user),
  }
}

async function createMonitoredEndpoint(req, res, next) {
  try {
    const project = await findAccessibleProject(req.validatedEndpoint.projectId, req.user)
    if (!project) {
      return res.status(404).json({ success: false, message: "Project not found." })
    }

    const { projectId, ...fields } = req.validatedEndpoint
    const endpoint = await MonitoredEndpoint.create({
      ...fields,
      project: project._id,
      owner: project.owner,
      nextCheckAt: new Date(),
    })
    return res.status(201).json({
      success: true,
      message: "Monitored endpoint created successfully.",
      data: { endpoint },
    })
  } catch (error) {
    if (error?.name === "ValidationError") {
      return res.status(400).json({ success: false, message: "Please provide valid endpoint details." })
    }
    return next(error)
  }
}

async function getAllMonitoredEndpoints(req, res, next) {
  try {
    const { page, limit, isActive, projectId } = req.monitorListQuery
    const filter = { deletedAt: null, ...endpointAccessFilter(req.user) }
    if (isActive !== undefined) filter.isActive = isActive
    if (projectId) {
      const project = await findAccessibleProject(projectId, req.user)
      filter.project = project ? project._id : null
    }
    const [endpoints, total] = await Promise.all([
      MonitoredEndpoint.find(filter)
        .populate("project", "name status owner")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      MonitoredEndpoint.countDocuments(filter),
    ])
    return res.status(200).json({
      success: true,
      data: {
        endpoints,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    })
  } catch (error) {
    return next(error)
  }
}

async function getMonitoredEndpoint(req, res, next) {
  try {
    const endpoint = await MonitoredEndpoint.findOne(endpointQuery(req.params.monitorId, req.user))
      .populate("project", "name status owner")
      .lean()
    if (!endpoint) {
      return res.status(404).json({ success: false, message: "Monitored endpoint not found." })
    }
    return res.status(200).json({ success: true, data: { endpoint } })
  } catch (error) {
    return next(error)
  }
}

async function updateMonitoredEndpoint(req, res, next) {
  try {
    const existing = await MonitoredEndpoint.findOne(endpointQuery(req.params.monitorId, req.user))
    if (!existing) {
      return res.status(404).json({ success: false, message: "Monitored endpoint not found." })
    }
    const endpoint = await MonitoredEndpoint.findOneAndUpdate(
      endpointQuery(req.params.monitorId, req.user),
      { $set: { ...req.validatedEndpoint, nextCheckAt: new Date() } },
      { new: true, runValidators: true }
    ).populate("project", "name status owner")
    return res.status(200).json({
      success: true,
      message: "Monitored endpoint updated successfully.",
      data: { endpoint },
    })
  } catch (error) {
    if (error?.name === "ValidationError") {
      return res.status(400).json({ success: false, message: "Please provide valid endpoint details." })
    }
    return next(error)
  }
}

async function deleteMonitoredEndpoint(req, res, next) {
  try {
    const endpoint = await MonitoredEndpoint.findOneAndUpdate(
      endpointQuery(req.params.monitorId, req.user),
      { $set: { isActive: false, deletedAt: new Date() } },
      { new: true }
    )
    if (!endpoint) {
      return res.status(404).json({ success: false, message: "Monitored endpoint not found." })
    }
    return res.status(200).json({
      success: true,
      message: "Monitored endpoint removed; check history and incidents were retained.",
    })
  } catch (error) {
    return next(error)
  }
}

async function triggerManualCheck(req, res, next) {
  try {
    const endpoint = await MonitoredEndpoint.findOne(endpointQuery(req.params.monitorId, req.user)).select("_id isActive")
    if (!endpoint || !endpoint.isActive) {
      return res.status(404).json({ success: false, message: "Monitored endpoint not found or inactive." })
    }
    const check = await monitorEndpoint(endpoint._id, { manual: true })
    if (!check) {
      return res.status(429).json({
        success: false,
        message: "A check was run recently. Please wait before requesting another manual check.",
      })
    }
    return res.status(200).json({
      success: true,
      message: "Monitoring check completed.",
      data: { check },
    })
  } catch (error) {
    return next(error)
  }
}

async function getChecksHistory(req, res, next) {
  try {
    const endpoint = await MonitoredEndpoint.findOne(endpointQuery(req.params.monitorId, req.user)).select("_id")
    if (!endpoint) {
      return res.status(404).json({ success: false, message: "Monitored endpoint not found." })
    }
    return res.status(200).json({
      success: true,
      data: await listChecks(endpoint._id, req.pagination),
    })
  } catch (error) {
    return next(error)
  }
}

async function getCheckStatsHandler(req, res, next) {
  try {
    const endpoint = await MonitoredEndpoint.findOne(endpointQuery(req.params.monitorId, req.user)).select("_id")
    if (!endpoint) {
      return res.status(404).json({ success: false, message: "Monitored endpoint not found." })
    }
    return res.status(200).json({
      success: true,
      data: { stats: await getCheckStats(endpoint._id) },
    })
  } catch (error) {
    return next(error)
  }
}

async function getLatestCheckHandler(req, res, next) {
  try {
    const endpoint = await MonitoredEndpoint.findOne(endpointQuery(req.params.monitorId, req.user)).select("_id")
    if (!endpoint) {
      return res.status(404).json({ success: false, message: "Monitored endpoint not found." })
    }
    const check = await getLatestCheck(endpoint._id)
    if (!check) {
      return res.status(404).json({ success: false, message: "No monitoring checks found for this endpoint." })
    }
    return res.status(200).json({ success: true, data: { check } })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  createMonitoredEndpoint,
  deleteMonitoredEndpoint,
  endpointAccessFilter,
  endpointQuery,
  getAllMonitoredEndpoints,
  getCheckStatsHandler,
  getChecksHistory,
  getLatestCheckHandler,
  getMonitoredEndpoint,
  triggerManualCheck,
  updateMonitoredEndpoint,
}
