const SCORE_FACTORS = [
  {
    field: "description",
    points: 20,
    isComplete: (bug) => textValue(bug.description).length >= 50,
  },
  {
    field: "stepsToReproduce",
    points: 30,
    isComplete: (bug) => textValue(bug.stepsToReproduce).length > 0,
  },
  {
    field: "expectedResult",
    points: 15,
    isComplete: (bug) => textValue(bug.expectedResult).length > 0,
  },
  {
    field: "actualResult",
    points: 15,
    isComplete: (bug) => textValue(bug.actualResult).length > 0,
  },
  {
    field: "environment",
    points: 10,
    isComplete: (bug) => textValue(bug.environment).length > 0,
  },
  {
    field: "project",
    points: 10,
    isComplete: (bug) => Boolean(bug.project),
  },
]

function textValue(value) {
  return typeof value === "string" ? value.trim() : ""
}

function calculateReproScore(bug) {
  const missingFields = SCORE_FACTORS
    .filter((factor) => !factor.isComplete(bug))
    .map((factor) => factor.field)
  const score = SCORE_FACTORS.reduce(
    (total, factor) => total + (factor.isComplete(bug) ? factor.points : 0),
    0
  )

  return { score, missingFields }
}

module.exports = { calculateReproScore }
