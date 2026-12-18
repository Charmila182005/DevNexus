const test = require("node:test")
const assert = require("node:assert/strict")
const { calculateReproScore } = require("../src/utils/reproScore")

test("scores a complete report at 100 and returns no missing fields", () => {
  const result = calculateReproScore({
    description: "A sufficiently detailed description that explains the issue.",
    stepsToReproduce: "1. Open the page\n2. Submit the form",
    expectedResult: "The confirmation page should appear.",
    actualResult: "The page remains blank after submitting.",
    environment: "Chrome 131 on Windows 11",
    project: "project-id",
  })

  assert.deepEqual(result, { score: 100, missingFields: [] })
})

test("awards only completed factors and reports missing fields deterministically", () => {
  const result = calculateReproScore({
    description: "Short description",
    stepsToReproduce: "  ",
    expectedResult: "Expected",
    actualResult: "",
    environment: "Firefox",
    project: "project-id",
  })

  assert.deepEqual(result, {
    score: 35,
    missingFields: ["description", "stepsToReproduce", "actualResult"],
  })
})

test("handles an empty report at zero and the description completeness boundary", () => {
  assert.deepEqual(calculateReproScore({}), {
    score: 0,
    missingFields: [
      "description",
      "stepsToReproduce",
      "expectedResult",
      "actualResult",
      "environment",
      "project",
    ],
  })

  const atBoundary = calculateReproScore({
    description: "x".repeat(50),
  })
  assert.equal(atBoundary.score, 20)
  assert.equal(atBoundary.missingFields.includes("description"), false)
})
