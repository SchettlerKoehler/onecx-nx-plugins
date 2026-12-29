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
          // Published React dependencies use Nx 22.7, the version written into generated React apps;
          // repository tooling uses Nx 24.
          ignoredDependencies: ['@nx/devkit', '@nx/eslint-plugin'],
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
