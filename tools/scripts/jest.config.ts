const preset = require('../../jest.preset.js');

module.exports = {
  ...preset,
  displayName: 'scripts',
  rootDir: '../..',
  roots: ['<rootDir>/tools/scripts'],
  // The `.mjs` scripts run as native ES modules, so their specs are `.spec.mjs`.
  testMatch: ['**/*.spec.{ts,mjs}'],
  transform: {
    '^.+\\.[tj]s$': [
      'ts-jest',
      { tsconfig: '<rootDir>/tools/scripts/tsconfig.spec.json' },
    ],
  },
  moduleFileExtensions: ['ts', 'js', 'mjs', 'json'],
  coverageDirectory: '<rootDir>/coverage/tools/scripts',
  collectCoverageFrom: [
    'copy-build.js',
    'tools/scripts/*.{mjs,js,ts}',
    '!tools/scripts/*.spec.{ts,mjs}',
    // Test harness, not shipped: the registry of the e2e run and the fixture
    // of the generator tests.
    '!tools/scripts/{start,stop}-local-registry.ts',
    '!tools/scripts/stage-pre-commit-fixture.js',
    '!tools/scripts/jest.config.ts',
  ],
  coverageThreshold: {
    global: { statements: 100, branches: 100, functions: 100, lines: 100 },
  },
};
