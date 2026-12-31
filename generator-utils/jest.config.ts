module.exports = {
  displayName: 'generator-utils',
  preset: '../jest.preset.js',
  globalSetup: '../tools/scripts/stage-pre-commit-fixture.js',
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  moduleFileExtensions: ['ts', 'js', 'cjs', 'html'],
  coverageDirectory: '../coverage/generator-utils',
  collectCoverageFrom: [
    'src/**/*.{ts,cjs}',
    '!src/**/*.spec.ts',
    // Test helpers, not shipped.
    '!src/**/*.test-utils.ts',
    // Type declarations without runtime code.
    '!src/**/*.d.ts',
  ],
  coverageThreshold: {
    global: { statements: 100, branches: 100, functions: 100, lines: 100 },
  },
};
