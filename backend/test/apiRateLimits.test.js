const test = require("node:test");
const assert = require("node:assert/strict");
const authenticate = require("../src/middleware/authenticate");
const {
  authenticatedApiRateLimit,
  getAuthenticatedUserRateLimitKey,
} = require("../src/middleware/apiRateLimits");
const authRoutes = require("../src/routes/authRoutes");
const bugRoutes = require("../src/routes/bugRoutes");
const incidentRoutes = require("../src/routes/incidentRoutes");
const monitorRoutes = require("../src/routes/monitorRoutes");
const projectRoutes = require("../src/routes/projectRoutes");
const taskRoutes = require("../src/routes/taskRoutes");

test("authenticated API limits are keyed to the authenticated user ID", () => {
  assert.equal(
    getAuthenticatedUserRateLimitKey({ user: { _id: "user-1" } }),
    "user-1"
  );
  assert.notEqual(
    getAuthenticatedUserRateLimitKey({ user: { _id: "user-1" } }),
    getAuthenticatedUserRateLimitKey({ user: { _id: "user-2" } })
  );
});

test("protected API routers authenticate before applying per-user limits", () => {
  for (const router of [
    projectRoutes,
    bugRoutes,
    monitorRoutes,
    incidentRoutes,
    taskRoutes,
  ]) {
    assert.equal(router.stack[0].handle, authenticate);
    assert.equal(router.stack[1].handle, authenticatedApiRateLimit);
  }

  const authenticatedAuthRoutes = authRoutes.stack
    .filter((layer) => layer.route)
    .flatMap((layer) => layer.route.stack.map((routeLayer) => routeLayer.handle));
  assert.ok(authenticatedAuthRoutes.includes(authenticate));
  assert.ok(authenticatedAuthRoutes.includes(authenticatedApiRateLimit));
});
