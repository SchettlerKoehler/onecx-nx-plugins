import scope from './tools/mutation-scope.cjs';

// Mutation testing of the sources with the Vitest tests. `npm run test:mutation` mutates every source.
const extensions = scope.EXTENSIONS.join(',');

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: scope.VITEST_CONFIG },
  mutate: [
    scope.SOURCES,
    `!src/**/*.{${[...scope.TEST_SUFFIXES, 'd'].join(',')}}.{${extensions}}`,
    ...scope.NOT_MUTATED_FILES.map((file) => `!${file}`),
    `!${scope.GENERATED}**`,
  ],
  ignorePatterns: scope.IGNORE_PATTERNS,
  // A copy left behind would be picked up by the next test run.
  cleanTempDir: 'always',
  reporters: ['clear-text', 'progress', 'html', 'json'],
  htmlReporter: { fileName: 'reports/mutation/mutation.html' },
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
};
