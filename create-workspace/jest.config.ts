/* eslint-disable */
module.exports = {
  displayName: 'create-workspace',
  preset: '../jest.preset.js',
  transform: {
    '^.+\\.[tj]s$': [
      '<rootDir>/jest.shebang-transform.js',
      { tsconfig: '<rootDir>/tsconfig.spec.json' },
    ],
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  coverageDirectory: '../coverage/create-workspace',
  collectCoverageFrom: [
    'bin/**/*.ts',
    '!bin/**/*.spec.ts',
    // Test helpers, not shipped.
    '!bin/**/*.test-utils.ts',
  ],
  coverageThreshold: {
    global: { statements: 100, branches: 100, functions: 100, lines: 100 },
  },
};
