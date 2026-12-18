const Project = require("../models/Project");
const User = require("../models/User");

function accessFilter(user) {
  if (user.role === "Admin") {
    return {};
  }

  if (user.role === "Tester") {
    return { $or: [{ owner: user._id }, { members: user._id }] };
  }

  return { owner: user._id };
}

function getProjectQuery(projectId, user) {
  return { _id: projectId, ...accessFilter(user) };
}

function populateProject(query) {
  return query
    .populate("owner", "name role")
    .populate("members", "name role");
}

async function populateProjectDocument(project) {
  await project.populate("owner", "name role");
  await project.populate("members", "name role");
  return project;
}

async function createProject(req, res, next) {
  try {
    const project = await Project.create({
      ...req.validatedProject,
      owner: req.user._id,
    });

    await populateProjectDocument(project);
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
      populateProject(Project.find(filter))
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
    const project = await populateProject(
      Project.findOne(getProjectQuery(req.params.projectId, req.user))
    );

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
    const project = await populateProject(
      Project.findOne(getProjectQuery(req.params.projectId, req.user))
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    Object.assign(project, req.validatedProject);
    await project.save();
    await populateProjectDocument(project);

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

async function updateProjectTesters(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication is required.",
    });
  }

  if (req.user.role !== "Admin") {
    return res.status(403).json({
      success: false,
      message: "You do not have permission to manage project Tester access.",
    });
  }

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

    const testers = await User.find({
      _id: { $in: req.validatedTesterIds },
      role: "Tester",
    })
      .select("_id")
      .lean();

    if (testers.length !== req.validatedTesterIds.length) {
      return res.status(400).json({
        success: false,
        message: "Select valid Tester accounts.",
      });
    }

    project.members = testers.map((tester) => tester._id);
    await project.save();
    await populateProjectDocument(project);

    return res.status(200).json({
      success: true,
      message: "Project Tester access updated.",
      data: { project },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  accessFilter,
  updateProject,
  updateProjectTesters,
};
