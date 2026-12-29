module.exports = {
  displayName: 'react-generator',
  preset: '../jest.preset.js',
  globalSetup: '../tools/scripts/stage-pre-commit-fixture.js',
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  coverageDirectory: '../coverage/react-generator',
  collectCoverageFrom: [
    'src/**/*.{ts,js}',
    // tests and their shared setup are not code under test
    '!src/**/*.spec.ts',
    '!src/testing/**',
    // type declarations have no runtime code
    '!src/**/*.d.ts',
    // copied into generated apps (or downloaded, `files-upstream`), never run by the generators
    '!src/**/files*/**',
  ],
  coverageThreshold: {
    global: { statements: 100, branches: 100, functions: 100, lines: 100 },
  },
};
