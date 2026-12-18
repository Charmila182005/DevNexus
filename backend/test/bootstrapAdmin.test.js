const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../src/models/User");
const { createFirstAdmin } = require("../scripts/bootstrapAdmin");

const credentials = {
  name: "  Initial Admin  ",
  email: "  ADMIN@example.com ",
  password: "correct-horse-battery",
};

test("creates the first account with the actual Admin role", async () => {
  let existenceFilter;
  class UserModel {
    constructor(fields) {
      Object.assign(this, fields);
    }

    static async exists(filter) {
      existenceFilter = filter;
      return null;
    }

    async save() {
      this.saved = true;
    }
  }

  const admin = await createFirstAdmin({ UserModel, ...credentials });

  assert.deepEqual(existenceFilter, { role: "Admin" });
  assert.equal(admin.name, "Initial Admin");
  assert.equal(admin.email, "admin@example.com");
  assert.equal(admin.role, "Admin");
  assert.equal(admin.saved, true);
});

test("uses the User model password hashing hook", async (t) => {
  const originalExists = User.exists;
  const originalSave = User.prototype.save;
  t.after(() => {
    User.exists = originalExists;
    User.prototype.save = originalSave;
  });

  User.exists = async () => null;
  User.prototype.save = async function saveWithoutDatabase() {
    await this.validate();
    return this;
  };

  const admin = await createFirstAdmin({ UserModel: User, ...credentials });

  assert.equal(admin.role, "Admin");
  assert.notEqual(admin.passwordHash, credentials.password);
  assert.equal(await admin.comparePassword(credentials.password), true);
});

test("refuses creation when an Admin already exists", async () => {
  let constructorCalled = false;
  class UserModel {
    constructor() {
      constructorCalled = true;
    }

    static async exists(filter) {
      assert.deepEqual(filter, { role: "Admin" });
      return { _id: "existing-admin" };
    }
  }

  await assert.rejects(
    createFirstAdmin({ UserModel, ...credentials }),
    { code: "ADMIN_EXISTS" }
  );
  assert.equal(constructorCalled, false);
});

test("rejects invalid input before querying or saving", async () => {
  let databaseQueried = false;
  class UserModel {
    static async exists() {
      databaseQueried = true;
      return null;
    }
  }

  for (const invalidInput of [
    { ...credentials, name: "A" },
    { ...credentials, email: "not-an-email" },
    { ...credentials, password: "short" },
    { ...credentials, password: "a".repeat(71) + "é" },
  ]) {
    await assert.rejects(
      createFirstAdmin({ UserModel, ...invalidInput }),
      { code: "INVALID_INPUT" }
    );
  }

  assert.equal(databaseQueried, false);
});
