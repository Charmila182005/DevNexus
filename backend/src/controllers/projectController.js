const Project = require("../models/Project");

function accessFilter(user) {
  if (user.role === "Admin") {
    return {};
  }

  return { owner: user._id };
}

function getProjectQuery(projectId, user) {
  return { _id: projectId, ...accessFilter(user) };
}

async function createProject(req, res, next) {
  try {
    const project = await Project.create({
      ...req.validatedProject,
      owner: req.user._id,
    });

    await project.populate("owner", "name email role");
    return res.status(201).json({
      success: true,
      message: "Project created successfully.",
      data: { project },
    });
  } catch (error) {
    if (error && error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Please provide valid project details.",
      });
    }

    return next(error);
  }
}

async function listProjects(req, res, next) {
  try {
    const { page, limit } = req.pagination;
    const filter = accessFilter(req.user);
    const [projects, total] = await Promise.all([
      Project.find(filter)
        .populate("owner", "name email role")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Project.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        projects,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function getProject(req, res, next) {
  try {
    const project = await Project.findOne(
      getProjectQuery(req.params.projectId, req.user)
    ).populate("owner", "name email role");

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: { project },
    });
  } catch (error) {
    return next(error);
  }
}

async function updateProject(req, res, next) {
  try {
    const project = await Project.findOne(
      getProjectQuery(req.params.projectId, req.user)
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    Object.assign(project, req.validatedProject);
    await project.save();
    await project.populate("owner", "name email role");

    return res.status(200).json({
      success: true,
      message: "Project updated successfully.",
      data: { project },
    });
  } catch (error) {
    if (error && error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Please provide valid project details.",
      });
    }

    return next(error);
  }
}

async function deleteProject(req, res, next) {
  try {
    const project = await Project.findOneAndDelete(
      getProjectQuery(req.params.projectId, req.user)
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
};
