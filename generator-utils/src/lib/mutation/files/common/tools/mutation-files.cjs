// Which sources to mutate for the changes since a base ref. The lists come from tools/mutation-scope.cjs.

// `--mutate` would split other names or read them as a pattern.
const SAFE_NAME = /^[\w./-]+$/;
// The names in mutated code. With them, a test could fail because a mutant is active, whatever the mutant does.
const STRYKER_NAME = /__stryker|stry(MutAct|Cov|NS)_/i;

// Matches the end of a test file, with the ending and the extension.
function testPattern({ TEST_ENDINGS, EXTENSIONS }) {
  const endings = TEST_ENDINGS.map((ending) =>
    ending.replaceAll('.', '\\.').replaceAll('*', '[\\w-]+')
  );
  return new RegExp(`(${endings.join('|')})\\.(${EXTENSIONS.join('|')})$`);
}

/** Tells sources from tests, as the scope defines them. */
function classify(scope) {
  const test = testPattern(scope);
  const source = new RegExp(`^src/.+\\.(${scope.EXTENSIONS.join('|')})$`);
  const isExcluded = (file) =>
    test.test(file) ||
    /\.d\.ts$/.test(file) ||
    scope.NOT_MUTATED_FILES.includes(file) ||
    scope.NOT_MUTATED_DIRECTORIES.some((directory) =>
      file.startsWith(directory)
    );
  return {
    scope,
    test,
    isSource: (file) => source.test(file) && !isExcluded(file),
    isTest: (file) => file.startsWith('src/') && test.test(file),
  };
}

// The names a spec path can stand for: `a-b.c` gives `a-b.c`, `a-b` and `a`.
function stems(path) {
  const shorter = path.replace(/[.-][^./-]*$/, '');
  return shorter === path ? [path] : [path, ...stems(shorter)];
}

// `a.b.test.ts` and `a-b.test.ts` test `a.ts`, `a.page.tsx` and the like.
function testedSource(testFile, exists, kinds) {
  const { EXTENSIONS, SOURCE_TYPES } = kinds.scope;
  return stems(testFile.replace(kinds.test, ''))
    .flatMap((stem) => SOURCE_TYPES.map((type) => `${stem}${type}`))
    .flatMap((path) => EXTENSIONS.map((extension) => `${path}.${extension}`))
    .find((candidate) => kinds.isSource(candidate) && exists(candidate));
}

// The sources that changed, by path, with their path before the change if they were a source then.
function changedSources(changes, { isSource }) {
  const sources = changes.filter(({ after }) => after && isSource(after));
  const unsafe = sources.find(({ after }) => !SAFE_NAME.test(after));
  if (unsafe) {
    throw new Error(
      `Rename ${unsafe.after}: use only letters, digits, "_", "-" and "." in names of sources.`
    );
  }
  return new Map(
    sources.map(({ before, after }) => [
      after,
      before && isSource(before) ? before : undefined,
    ])
  );
}

// Whether a file existed in the merge base, at that path.
function existedBefore(changes, exists) {
  const old = new Set(changes.map(({ before }) => before));
  const added = new Set(changes.map(({ after }) => after));
  return (file) => old.has(file) || (exists(file) && !added.has(file));
}

// The sources each changed test file tests. A test that existed in the merge base is also matched with the sources of
// that time: they may have moved, or a new source may have a name that fits the test better.
function changedTests(changes, exists, kinds) {
  const { isTest } = kinds;
  const moved = new Map(
    changes
      .filter(({ before }) => before)
      .map(({ before, after }) => [before, after])
  );
  const lookup = {
    exists,
    existed: existedBefore(changes, exists),
    moved,
    kinds,
  };
  return changes
    .filter(({ before, after }) =>
      [before, after].some((file) => file && isTest(file))
    )
    .map((change) => ({
      test: change.after ?? change.before,
      existed: Boolean(change.before),
      sources: sourcesOfTest(change, lookup),
    }));
}

function sourcesOfTest({ before, after }, { exists, existed, moved, kinds }) {
  const { isSource, isTest } = kinds;
  const nowAt = (source) => (moved.has(source) ? moved.get(source) : source);
  const tests = [...new Set([before, after])].filter(
    (file) => file && isTest(file)
  );
  const former =
    before && isTest(before)
      ? nowAt(testedSource(before, existed, kinds))
      : undefined;
  return [
    former,
    ...tests.map((test) => testedSource(test, exists, kinds)),
  ].filter((file) => file && isSource(file));
}

/**
 * The sources to mutate. `before` is the path in the merge base, if the source existed. `testsChanged` says that a test
 * that existed before was changed, moved or deleted, so it may notice less than before. `unmatched` lists the changed
 * test files without a source of that name, `notMutated` the other changed files under `src/`.
 */
function mutationPlan(changes, exists, scope) {
  const kinds = classify(scope);
  const changed = changedSources(changes, kinds);
  const tests = changedTests(changes, exists, kinds);
  const paths = changes.map(({ before, after }) => after ?? before);
  return {
    sources: plannedSources(changed, tests),
    unmatched: tests
      .filter(({ sources }) => sources.length === 0)
      .map(({ test }) => test),
    notMutated: paths.filter(
      (file) =>
        file.startsWith('src/') && !kinds.isTest(file) && !kinds.isSource(file)
    ),
  };
}

function plannedSources(changed, tests) {
  const weakened = new Set(
    tests.filter(({ existed }) => existed).flatMap(({ sources }) => sources)
  );
  const files = [
    ...new Set([...changed.keys(), ...tests.flatMap(({ sources }) => sources)]),
  ].sort();
  return files.map((file) => ({
    file,
    before: changed.has(file) ? changed.get(file) : file,
    testsChanged: weakened.has(file),
  }));
}

/** The changed files under `src/` that contain a name of Stryker. `read` returns the content of a file. */
const namesStryker = (changes, read) =>
  changes
    .map(({ after }) => after)
    .filter(
      (file) => file?.startsWith('src/') && STRYKER_NAME.test(read(file))
    );

module.exports = { mutationPlan, namesStryker };
