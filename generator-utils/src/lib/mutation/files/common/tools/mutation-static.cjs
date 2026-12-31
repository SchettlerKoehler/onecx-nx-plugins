// Judges static mutants, which a run with `--ignoreStatic` leaves out: code that runs when a module is loaded, in
// `beforeAll` or in a `describe` body.
const { identity, place } = require('./mutation-place.cjs');
const {
  allMutants,
  isStatic,
  isUndetected,
} = require('./mutation-summary.cjs');

// If tests also run the code themselves, only those tests had to notice the mutant, but others may.
const needsAllTests = (mutant) =>
  isStatic(mutant) || (mutant.static === true && isUndetected(mutant));

const key = (mutant) => identity(mutant.file, mutant);

// The new results of the open mutants, by their identity.
function judgedAgain(open, mutatePlaces) {
  const places = [...new Set(open.map((mutant) => place(mutant.file, mutant)))];
  const judged = new Map(
    allMutants(mutatePlaces(places)).map((mutant) => [key(mutant), mutant])
  );
  const missing = open.find((mutant) => !judged.has(key(mutant)));
  if (missing) {
    throw new Error(
      `Stryker did not judge the static mutant at ${place(
        missing.file,
        missing
      )}`
    );
  }
  return new Map(open.map((mutant) => [key(mutant), judged.get(key(mutant))]));
}

function withResults(report, results) {
  const withResult = (file) => (mutant) =>
    results.get(identity(file, mutant)) ?? mutant;
  const files = Object.entries(report.files).map(([file, content]) => [
    file,
    { ...content, mutants: content.mutants.map(withResult(file)) },
  ]);
  return { ...report, files: Object.fromEntries(files) };
}

/**
 * Runs the static mutants for which `isRelevant` again, with all tests that load their file, and returns the report
 * with the new results. `mutatePlaces` runs Stryker without `--ignoreStatic` on a list of places.
 */
function judgeStatic(report, isRelevant, mutatePlaces) {
  const open = allMutants(report).filter(
    (mutant) => needsAllTests(mutant) && isRelevant(mutant)
  );
  return open.length === 0
    ? report
    : withResults(report, judgedAgain(open, mutatePlaces));
}

module.exports = { judgeStatic };
