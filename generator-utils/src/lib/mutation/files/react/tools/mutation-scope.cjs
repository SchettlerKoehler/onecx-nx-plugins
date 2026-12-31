// What mutation testing covers in this application. The other tools/mutation-*.cjs files and
// stryker.config.mjs read their lists from here.
module.exports = {
  VITEST_CONFIG: 'vite.config.ts',
  SOURCES: 'src/**/*.{ts,tsx}',
  EXTENSIONS: ['ts', 'tsx'],
  // Files named `<name>.<suffix>.<extension>` are tests of `<name>`.
  TEST_SUFFIXES: ['test', 'spec'],
  // A test can be named after a source without its type: `book-search.test.tsx` tests `book-search.page.tsx`.
  SOURCE_TYPES: ['', '.page', '.component', '.hook'],
  // Written by openapi-generator.
  GENERATED: 'src/api/generated/',
  // Start files and test setup.
  NOT_MUTATED_FILES: ['src/main.tsx', 'src/bootstrap.ts', 'src/setupTests.ts'],
  // A small tested source, always mutated too. See tools/mutation-run.cjs.
  COVERED_SOURCE: 'src/mutation-anchor.ts',
  IGNORE_PATTERNS: ['.nx', 'dist', 'reports'],
};
