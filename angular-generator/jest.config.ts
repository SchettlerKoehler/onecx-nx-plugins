/* eslint-disable */
module.exports = {
  displayName: 'angular-generator',
  preset: '../jest.preset.js',
  globalSetup: '../tools/scripts/stage-pre-commit-fixture.js',
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  coverageDirectory: '../coverage/angular-generator',
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.spec.ts',
    // Test helpers, not shipped.
    '!src/**/*.test-utils.ts',
    // Type declarations without runtime code.
    '!src/**/*.d.ts',
    // Templates of the generated app; its own tests cover them.
    '!src/generators/*/files/**',
  ],
  coverageThreshold: {
    global: { statements: 100, branches: 100, functions: 100, lines: 100 },
  },
};
