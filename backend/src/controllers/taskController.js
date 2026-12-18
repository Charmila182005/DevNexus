const Project = require("../models/Project");
const Task = require("../models/Task");

function projectAccessFilter(user) {
  if (user.role === "Admin") return {};
  if (user.role === "Tester") {
    return { $or: [{ owner: user._id }, { members: user._id }] };
  }
  return { owner: user._id };
}

async function findAccessibleProject(projectId, user) {
  return Project.findOne({
    _id: projectId,
    ...projectAccessFilter(user),
  }).select("_id");
}

async function getVisibleProjectIds(user) {
  const projects = await Project.find(projectAccessFilter(user))
    .select("_id")
    .lean();
  return projects.map((project) => project._id);
}

function populateTask(query) {
  return query
    .populate("project", "name status")
    .populate("createdBy", "name role");
}

async function populateTaskDocument(task) {
  await task.populate("project", "name status");
  await task.populate("createdBy", "name role");
  return task;
}

async function createTask(req, res, next) {
  try {
    const project = await findAccessibleProject(
      req.validatedTask.projectId,
      req.user
    );
    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    const { projectId, ...fields } = req.validatedTask;
    const task = await Task.create({
      ...fields,
      project: project._id,
      createdBy: req.user._id,
    });
    const populatedTask = await populateTaskDocument(task);

    return res.status(201).json({
      success: true,
      message: "Task created successfully.",
      data: { task: populatedTask },
    });
  } catch (error) {
    if (error && error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Please provide valid task details.",
      });
    }

    return next(error);
  }
}

async function listTasks(req, res, next) {
  try {
    const { page, limit, projectId, status } = req.taskListQuery;
    let visibleProjectIds;

    if (projectId) {
      const project = await findAccessibleProject(projectId, req.user);
      visibleProjectIds = project ? [project._id] : [];
    } else {
      visibleProjectIds = await getVisibleProjectIds(req.user);
    }

    const filter = { project: { $in: visibleProjectIds } };
    if (status) filter.status = status;

    const [tasks, total] = await Promise.all([
      populateTask(
        Task.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      ).lean(),
      Task.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        tasks,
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

async function updateTaskStatus(req, res, next) {
  try {
    const visibleProjectIds = await getVisibleProjectIds(req.user);
    const task = await Task.findOne({
      _id: req.params.taskId,
      project: { $in: visibleProjectIds },
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    task.status = req.validatedTaskStatus.status;
    await task.save();
    const populatedTask = await populateTaskDocument(task);

    return res.status(200).json({
      success: true,
      message: "Task status updated successfully.",
      data: { task: populatedTask },
    });
  } catch (error) {
    if (error && error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid task status.",
      });
    }

    return next(error);
  }
}

module.exports = {
  createTask,
  findAccessibleProject,
  getVisibleProjectIds,
  listTasks,
  projectAccessFilter,
  updateTaskStatus,
};
