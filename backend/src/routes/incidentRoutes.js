const express = require("express")
const {
  getIncident,
  listIncidents,
  updateIncident,
} = require("../controllers/incidentController")
const authenticate = require("../middleware/authenticate")
const authorizeRoles = require("../middleware/authorizeRoles")
const { authenticatedApiRateLimit } = require("../middleware/apiRateLimits")
const {
  validateIncidentId,
  validateIncidentUpdate,
  validatePagination,
} = require("../validators/monitorValidators")

const router = express.Router()

router.use(authenticate)
router.use(authenticatedApiRateLimit)
router.get("/", validatePagination, listIncidents)
router.get("/:incidentId", validateIncidentId, getIncident)
router.put(
  "/:incidentId",
  authorizeRoles("Admin", "Developer"),
  validateIncidentId,
  validateIncidentUpdate,
  updateIncident
)
router.post(
  "/:incidentId/acknowledge",
  authorizeRoles("Admin", "Developer"),
  validateIncidentId,
  (req, res, next) => {
    if (Object.keys(req.body || {}).length > 0) {
      return res.status(400).json({ success: false, message: "This action does not accept a request body." })
    }
    req.body = { status: "In Progress" }
    return next()
  },
  validateIncidentUpdate,
  updateIncident
)
router.post(
  "/:incidentId/resolve",
  authorizeRoles("Admin", "Developer"),
  validateIncidentId,
  (req, res, next) => {
    if (Object.keys(req.body || {}).length > 0) {
      return res.status(400).json({ success: false, message: "This action does not accept a request body." })
    }
    req.body = { status: "Resolved" }
    return next()
  },
  validateIncidentUpdate,
  updateIncident
)

module.exports = router
