const { dirname } = require('path');

// @nx/vite requires @nx/eslint without declaring it. Resolve the copy that belongs
// to @nx/react (same Nx line as a user install), not the hoisted tooling version.
const nxEslintRoot = dirname(
  require.resolve('@nx/eslint/package.json', {
    paths: [dirname(require.resolve('@nx/react/package.json'))],
  })
);

module.exports = {
  displayName: 'react-generator',
  preset: '../jest.preset.js',
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  moduleNameMapper: {
    '^@nx/eslint/src/(.*)$': `${nxEslintRoot}/src/$1`,
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  coverageDirectory: '../coverage/react-generator',
};
