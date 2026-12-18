const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const User = require("../src/models/User");
const { login } = require("../src/controllers/authController");
const authenticate = require("../src/middleware/authenticate");
const { validateLogin } = require("../src/validators/authValidators");

const TEST_SECRET = "unit-test-only-secret-with-at-least-32-bytes";
const TEST_USER_ID = "64b000000000000000000001";

function makeResponse() {
  return {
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
}

function setAuthConfiguration(t) {
  const previousSecret = process.env.JWT_SECRET;
  const previousExpiry = process.env.JWT_EXPIRES_IN;
  process.env.JWT_SECRET = TEST_SECRET;
  process.env.JWT_EXPIRES_IN = "1h";
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
    if (previousExpiry === undefined) delete process.env.JWT_EXPIRES_IN;
    else process.env.JWT_EXPIRES_IN = previousExpiry;
  });
}

test("login signs the database user's actual role after password verification", async (t) => {
  setAuthConfiguration(t);
  const originalFindOne = User.findOne;
  t.after(() => { User.findOne = originalFindOne; });

  const account = {
    id: TEST_USER_ID,
    name: "Tester",
    email: "tester@example.com",
    role: "Tester",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    comparePassword: async (password) => password === "correct-password",
  };
  User.findOne = () => ({
    select: async (fields) => {
      assert.equal(fields, "+passwordHash");
      return account;
    },
  });

  const res = makeResponse();
  await login(
    { validatedBody: { email: account.email, password: "correct-password" } },
    res,
    (error) => { throw error; }
  );

  const tokenPayload = jwt.verify(res.body.data.token, TEST_SECRET, {
    algorithms: ["HS256"],
    audience: "devnexus-client",
    issuer: "devnexus-api",
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.user.role, "Tester");
  assert.equal(tokenPayload.role, "Tester");
  assert.equal("passwordHash" in res.body.data.user, false);
});

test("login rejects a wrong password without returning a token", async (t) => {
  setAuthConfiguration(t);
  const originalFindOne = User.findOne;
  t.after(() => { User.findOne = originalFindOne; });

  User.findOne = () => ({
    select: async () => ({
      comparePassword: async () => false,
    }),
  });
  const res = makeResponse();

  await login(
    { validatedBody: { email: "tester@example.com", password: "wrong-password" } },
    res,
    (error) => { throw error; }
  );

  assert.equal(res.statusCode, 401);
  assert.equal("data" in res.body, false);
});

test("login validation rejects missing credentials", () => {
  const res = makeResponse();
  let nextCalled = false;
  validateLogin({ body: { email: "not-an-email", password: "" } }, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 400);
});

test("authentication rejects a token role that no longer matches the database", async (t) => {
  setAuthConfiguration(t);
  const originalFindById = User.findById;
  t.after(() => { User.findById = originalFindById; });

  User.findById = async () => ({ role: "Tester" });
  const token = jwt.sign(
    { role: "Developer" },
    TEST_SECRET,
    {
      algorithm: "HS256",
      audience: "devnexus-client",
      issuer: "devnexus-api",
      subject: TEST_USER_ID,
      expiresIn: "1h",
    }
  );
  const res = makeResponse();
  let nextCalled = false;

  await authenticate(
    { get: () => `Bearer ${token}` },
    res,
    () => { nextCalled = true; }
  );

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test("authentication rejects expired tokens before loading a user", async (t) => {
  setAuthConfiguration(t);
  const originalFindById = User.findById;
  let databaseLookup = false;
  t.after(() => { User.findById = originalFindById; });

  User.findById = async () => {
    databaseLookup = true;
    return null;
  };
  const token = jwt.sign(
    { role: "Developer" },
    TEST_SECRET,
    {
      algorithm: "HS256",
      audience: "devnexus-client",
      issuer: "devnexus-api",
      subject: TEST_USER_ID,
      expiresIn: -1,
    }
  );
  const res = makeResponse();

  await authenticate({ get: () => `Bearer ${token}` }, res, () => {});

  assert.equal(res.statusCode, 401);
  assert.equal(databaseLookup, false);
});
