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
};
