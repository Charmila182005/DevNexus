const express = require("express")
const {
  createMonitoredEndpoint,
  deleteMonitoredEndpoint,
  getAllMonitoredEndpoints,
  getCheckStatsHandler,
  getChecksHistory,
  getLatestCheckHandler,
  getMonitoredEndpoint,
  triggerManualCheck,
  updateMonitoredEndpoint,
} = require("../controllers/monitorController")
const authenticate = require("../middleware/authenticate")
const authorizeRoles = require("../middleware/authorizeRoles")
const { authenticatedApiRateLimit } = require("../middleware/apiRateLimits")
const {
  validateMonitoredEndpointBody,
  validateMonitorId,
  validateMonitorListQuery,
  validatePagination,
} = require("../validators/monitorValidators")

const router = express.Router()

router.use(authenticate)
router.use(authenticatedApiRateLimit)
router.get("/", validateMonitorListQuery, getAllMonitoredEndpoints)
router.post(
  "/",
  authorizeRoles("Admin", "Developer"),
  validateMonitoredEndpointBody,
  createMonitoredEndpoint
)
router.get("/:monitorId", validateMonitorId, getMonitoredEndpoint)
router.put(
  "/:monitorId",
  authorizeRoles("Admin", "Developer"),
  validateMonitorId,
  validateMonitoredEndpointBody,
  updateMonitoredEndpoint
)
router.delete("/:monitorId", authorizeRoles("Admin", "Developer"), validateMonitorId, deleteMonitoredEndpoint)
router.post("/:monitorId/check", authorizeRoles("Admin", "Developer"), validateMonitorId, triggerManualCheck)
router.get("/:monitorId/checks", validateMonitorId, validatePagination, getChecksHistory)
router.get("/:monitorId/stats", validateMonitorId, getCheckStatsHandler)
router.get("/:monitorId/latest", validateMonitorId, getLatestCheckHandler)

module.exports = router
