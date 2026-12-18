const express = require("express");
const {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProjectTesters,
  updateProject,
} = require("../controllers/projectController");
const {
  getProjectHealth,
  listProjectHealth,
} = require("../controllers/projectHealthController");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const { authenticatedApiRateLimit } = require("../middleware/apiRateLimits");
const {
  validatePagination,
  validateProjectBody,
  validateProjectId,
  validateProjectTesters,
} = require("../validators/projectValidators");

const router = express.Router();

router.use(authenticate);
router.use(authenticatedApiRateLimit);
router.get("/", validatePagination, listProjects);
router.get("/health", listProjectHealth);
router.get("/:projectId/health", validateProjectId, getProjectHealth);
router.put(
  "/:projectId/testers",
  authorizeRoles("Admin"),
  validateProjectId,
  validateProjectTesters,
  updateProjectTesters
);
router.post(
  "/",
  authorizeRoles("Admin", "Developer"),
  validateProjectBody,
  createProject
);
router.get("/:projectId", validateProjectId, getProject);
router.patch(
  "/:projectId",
  authorizeRoles("Admin", "Developer"),
  validateProjectId,
  validateProjectBody,
  updateProject
);
router.delete(
  "/:projectId",
  authorizeRoles("Admin", "Developer"),
  validateProjectId,
  deleteProject
);

module.exports = router;
