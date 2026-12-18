const express = require("express");
const {
  createTask,
  listTasks,
  updateTaskStatus,
} = require("../controllers/taskController");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const { authenticatedApiRateLimit } = require("../middleware/apiRateLimits");
const {
  validateTaskBody,
  validateTaskId,
  validateTaskListQuery,
  validateTaskStatusBody,
} = require("../validators/taskValidators");

const router = express.Router();

router.use(authenticate);
router.use(authenticatedApiRateLimit);
router.get("/", validateTaskListQuery, listTasks);
router.post(
  "/",
  authorizeRoles("Admin", "Developer"),
  validateTaskBody,
  createTask
);
router.patch(
  "/:taskId/status",
  authorizeRoles("Admin", "Developer"),
  validateTaskId,
  validateTaskStatusBody,
  updateTaskStatus
);

module.exports = router;
