const Bug = require("../models/Bug")
const Project = require("../models/Project")
const { calculateReproScore } = require("../utils/reproScore")

function projectAccessFilter(user) {
  if (user.role === "Admin") return {}
  if (user.role === "Tester") {
    return { $or: [{ owner: user._id }, { members: user._id }] }
  }
  return { owner: user._id }
}

async function findAccessibleProject(projectId, user) {
  return Project.findOne({
    _id: projectId,
    ...projectAccessFilter(user),
  }).select("_id")
}

async function getVisibleProjectIds(user) {
  const projects = await Project.find(projectAccessFilter(user)).select("_id").lean()
  return projects.map((project) => project._id)
}

function populateBug(query) {
  return query
    .populate("project", "name status priority owner")
    .populate("reporter", "name role")
}

function bugResponse(bug) {
  const score = calculateReproScore(bug)
  const result = bug.toObject ? bug.toObject() : bug
  result.reproScore = score
  return result
}

async function createBug(req, res, next) {
  try {
    const project = await findAccessibleProject(req.validatedBug.projectId, req.user)
    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      })
    }

    const { projectId, ...fields } = req.validatedBug
    const score = calculateReproScore({ ...fields, project: project._id })
    const bug = await Bug.create({
      ...fields,
      project: project._id,
      reporter: req.user._id,
      status: "Open",
      reproScore: score,
    })
    const populatedBug = await populateBug(Bug.findById(bug._id))

    return res.status(201).json({
      success: true,
      message: "Bug report created successfully.",
      data: { bug: bugResponse(populatedBug) },
    })
  } catch (error) {
    if (error && error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Please provide valid bug report details.",
      })
    }
    return next(error)
  }
}

async function listBugs(req, res, next) {
  try {
    const { page, limit, projectId, status, severity } = req.bugListQuery
    const visibleProjectIds = projectId
      ? (await findAccessibleProject(projectId, req.user))
        ? [projectId]
        : []
      : await getVisibleProjectIds(req.user)
    const filter = { project: { $in: visibleProjectIds } }
    if (status) filter.status = status
    if (severity) filter.severity = severity

    const [bugs, total] = await Promise.all([
      populateBug(
        Bug.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      ).lean(),
      Bug.countDocuments(filter),
    ])

    return res.status(200).json({
      success: true,
      data: {
        bugs: bugs.map(bugResponse),
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    })
  } catch (error) {
    return next(error)
  }
}

async function getBug(req, res, next) {
  try {
    const visibleProjectIds = await getVisibleProjectIds(req.user)
    const bug = await populateBug(
      Bug.findOne({
        _id: req.params.bugId,
        project: { $in: visibleProjectIds },
      })
    )

    if (!bug) {
      return res.status(404).json({
        success: false,
        message: "Bug report not found.",
      })
    }

    return res.status(200).json({
      success: true,
      data: { bug: bugResponse(bug) },
    })
  } catch (error) {
    return next(error)
  }
}

async function updateBug(req, res, next) {
  try {
    const visibleProjectIds = await getVisibleProjectIds(req.user)
    const bug = await Bug.findOne({
      _id: req.params.bugId,
      project: { $in: visibleProjectIds },
    })

    if (!bug) {
      return res.status(404).json({
        success: false,
        message: "Bug report not found.",
      })
    }

    Object.assign(bug, req.validatedBug)
    bug.reproScore = calculateReproScore(bug)
    await bug.save()
    const populatedBug = await populateBug(Bug.findById(bug._id))

    return res.status(200).json({
      success: true,
      message: "Bug report updated successfully.",
      data: { bug: bugResponse(populatedBug) },
    })
  } catch (error) {
    if (error && error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Please provide valid bug report details.",
      })
    }
    return next(error)
  }
}

module.exports = {
  createBug,
  getBug,
  listBugs,
  projectAccessFilter,
  updateBug,
}
