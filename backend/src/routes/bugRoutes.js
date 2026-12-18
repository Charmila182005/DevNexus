const express = require("express")
const {
  createBug,
  getBug,
  listBugs,
  updateBug,
} = require("../controllers/bugController")
const authenticate = require("../middleware/authenticate")
const authorizeRoles = require("../middleware/authorizeRoles")
const { authenticatedApiRateLimit } = require("../middleware/apiRateLimits")
const {
  validateBugBody,
  validateBugId,
  validateBugListQuery,
} = require("../validators/bugValidators")

const router = express.Router()

router.use(authenticate)
router.use(authenticatedApiRateLimit)
router.get("/", validateBugListQuery, listBugs)
router.post("/", validateBugBody, createBug)
router.get("/:bugId", validateBugId, getBug)
router.patch(
  "/:bugId",
  authorizeRoles("Admin", "Developer"),
  validateBugId,
  validateBugBody,
  updateBug
)

module.exports = router
