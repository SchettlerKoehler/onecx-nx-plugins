import baseConfig from '../eslint.config.mjs';
import jsoncEslintParser from 'jsonc-eslint-parser';

export default [
  ...baseConfig,
  {
    files: ['**/*.json'],
    languageOptions: {
      parser: jsoncEslintParser,
    },
    rules: {
      '@nx/dependency-checks': [
        'error',
        {
          buildTargets: ['compile'],
          ignoredFiles: ['{projectRoot}/eslint.config.{js,cjs,mjs}'],
          // Published React dependencies stay on Nx 19; repository tooling uses Nx 24.
          // @nx/vite is never imported: Nx loads it while the preset runs, and without it here
          // Nx installs it into a temporary directory first.
          // Only tests import nx, to read and write workspaces on disk.
          ignoredDependencies: [
            '@nx/devkit',
            '@nx/eslint-plugin',
            '@nx/vite',
            'nx',
          ],
        },
      ],
    },
  },
  {
    files: ['**/package.json', '**/generators.json'],
    languageOptions: {
      parser: jsoncEslintParser,
    },
    rules: {
      '@nx/nx-plugin-checks': 'error',
    },
  },
];
