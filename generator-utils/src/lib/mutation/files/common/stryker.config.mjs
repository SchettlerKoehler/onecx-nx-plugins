import scope from './tools/mutation-scope.cjs';

// Mutation testing of the sources with the Vitest tests. `npm run test:mutation` mutates every source.
// A glob expands braces only around two or more entries.
const oneOf = (entries) =>
  entries.length > 1 ? `{${entries.join(',')}}` : entries[0];

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: scope.VITEST_CONFIG },
  mutate: [
    scope.SOURCES,
    `!src/**/*${oneOf([...scope.TEST_ENDINGS, '.d'])}.${oneOf(
      scope.EXTENSIONS
    )}`,
    ...scope.NOT_MUTATED_FILES.map((file) => `!${file}`),
    ...scope.NOT_MUTATED_DIRECTORIES.map((directory) => `!${directory}**`),
  ],
  ignorePatterns: scope.IGNORE_PATTERNS,
  // The first run of all tests takes long in a large application on a busy machine.
  dryRunTimeoutMinutes: 30,
  // A copy left behind would be picked up by the next test run.
  cleanTempDir: 'always',
  reporters: ['clear-text', 'progress', 'html', 'json'],
  htmlReporter: { fileName: 'reports/mutation/mutation.html' },
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
};
