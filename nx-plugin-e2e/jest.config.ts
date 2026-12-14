/* eslint-disable */
module.exports = {
  displayName: 'nx-plugin-e2e',
  preset: '../jest.preset.js',
  // Scope the run to the e2e sources. Without this, jest's default testMatch
  // ("**/?(*.)+(spec|test).[jt]s?(x)") also scans anything under the project
  // directory — e.g. generated workspaces preserved in ./tmp/nx-plugin-out — and
  // tries to run their specs against this project's tsconfig.
  roots: ['<rootDir>/src'],
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  coverageDirectory: '../coverage/nx-plugin-e2e',
  globalSetup: '../tools/scripts/start-local-registry.ts',
  globalTeardown: '../tools/scripts/stop-local-registry.ts',
};
