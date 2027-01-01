// What mutation testing covers in this application. The other tools/mutation-*.cjs files and
// stryker.config.mjs read their lists from here.
module.exports = {
  VITEST_CONFIG: 'vitest.config.mts',
  SOURCES: 'src/**/*.ts',
  EXTENSIONS: ['ts'],
  // Files whose name ends like this before the extension are tests, or code that only tests run, of the file without
  // the ending. `*` stands for any letters, digits, "_" and "-".
  TEST_ENDINGS: ['.spec', '.harness', '.test-*', '-test-*'],
  // A test can be named after a source without its type: `book-search.spec.ts` tests `book-search.component.ts`.
  SOURCE_TYPES: [
    '',
    '.component',
    '.service',
    '.effects',
    '.reducers',
    '.selectors',
    '.utils',
    '.module',
  ],
  // Written by openapi-generator, and test support code.
  NOT_MUTATED_DIRECTORIES: ['src/app/shared/generated/', 'src/app/testing/'],
  // Start files, test setup, and the constants that the production build swaps in.
  NOT_MUTATED_FILES: [
    'src/main.ts',
    'src/bootstrap.ts',
    'src/test-setup.ts',
    'src/environments/environment.prod.ts',
  ],
  // A small tested source, always mutated too. See tools/mutation-run.cjs.
  COVERED_SOURCE: 'src/mutation-anchor.ts',
  IGNORE_PATTERNS: ['.angular', '.nx', 'dist', 'reports'],
};
