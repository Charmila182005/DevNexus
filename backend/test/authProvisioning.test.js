const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validateRegister,
  validateUserProvisioning,
} = require("../src/validators/authValidators");
const authorizeRoles = require("../src/middleware/authorizeRoles");

function runValidator(validator, req) {
  const res = {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  let nextCalled = false;
  validator(req, res, () => {
    nextCalled = true;
  });
  return { req, res, nextCalled };
}

test("public registration always assigns Developer and rejects requested roles", () => {
  const registration = runValidator(validateRegister, {
    body: {
      name: "New User",
      email: "new@example.com",
      password: "valid-password",
    },
  });

  assert.equal(registration.nextCalled, true);
  assert.equal(registration.req.validatedBody.role, "Developer");

  for (const role of ["Admin", "Tester"]) {
    const attemptedRole = runValidator(validateRegister, {
      body: {
        name: "New User",
        email: "new@example.com",
        password: "valid-password",
        role,
      },
    });

    assert.equal(attemptedRole.nextCalled, false);
    assert.equal(attemptedRole.res.statusCode, 400);
    assert.ok(attemptedRole.res.body.errors.role);
  }
});

test("controlled provisioning accepts each supported role but requires valid roles", () => {
  for (const role of ["Admin", "Developer", "Tester"]) {
    const provision = runValidator(validateUserProvisioning, {
      body: {
        name: "Provisioned User",
        email: "provisioned@example.com",
        password: "valid-password",
        role,
      },
    });

    assert.equal(provision.nextCalled, true);
    assert.equal(provision.req.validatedProvisioning.role, role);
  }

  const invalidRole = runValidator(validateUserProvisioning, {
    body: {
      name: "Provisioned User",
      email: "provisioned@example.com",
      password: "valid-password",
      role: "Owner",
    },
  });

  assert.equal(invalidRole.nextCalled, false);
  assert.equal(invalidRole.res.statusCode, 400);
  assert.ok(invalidRole.res.body.errors.role);
});

test("account provisioning is restricted to Admin", () => {
  for (const role of ["Admin"]) {
    let nextCalled = false;
    authorizeRoles("Admin")({ user: { role } }, {
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    }, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  }

  for (const role of ["Developer", "Tester"]) {
    const res = {
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    };
    let nextCalled = false;
    authorizeRoles("Admin")({ user: { role } }, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
  }
});
