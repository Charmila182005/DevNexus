const Project = require("../models/Project");
const projectHealthService = require("../services/projectHealth");

function projectAccessFilter(user) {
  if (user.role === "Admin") return {};
  if (user.role === "Tester") {
    return { $or: [{ owner: user._id }, { members: user._id }] };
  }
  return { owner: user._id };
}

async function listProjectHealth(req, res, next) {
  try {
    const projects = await Project.find(projectAccessFilter(req.user))
      .select("_id name")
      .sort({ createdAt: -1, _id: -1 })
      .lean();
    const healthByProject =
      await projectHealthService.calculateProjectHealthForProjects(projects);

    return res.status(200).json({
      success: true,
      data: {
        projects: projects.map((project) => ({
          project,
          health: healthByProject.get(String(project._id)),
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function getProjectHealth(req, res, next) {
  try {
    const project = await Project.findOne({
      _id: req.params.projectId,
      ...projectAccessFilter(req.user),
    })
      .select("_id name")
      .lean();

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    const healthByProject =
      await projectHealthService.calculateProjectHealthForProjects([project]);
    return res.status(200).json({
      success: true,
      data: {
        project,
        health: healthByProject.get(String(project._id)),
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getProjectHealth,
  listProjectHealth,
  projectAccessFilter,
};
