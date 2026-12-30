/** @jest-environment node */
import { readJson, Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { execSync } from 'child_process';

import preCommitValidationGenerator from './generator';

jest.mock('child_process', () => ({
  ...jest.requireActual('child_process'),
  execSync: jest.fn(),
}));

const argv = process.argv;
beforeEach(() => {
  process.argv = ['node', 'nx', '--non-interactive'];
});
afterAll(() => {
  process.argv = argv;
});

const app = (): Tree => createTreeWithEmptyWorkspace({ formatter: 'prettier' });

describe('pre-commit-validation', () => {
  it('given no options, when run, then quality, secret and commit message checks are installed', async () => {
    const tree = app();

    await preCommitValidationGenerator(tree, {});

    expect(tree.exists('scripts/pre-commit-qa')).toBe(true);
    expect(tree.read('.husky/pre-commit', 'utf8')).toContain('secrets:check');
    expect(tree.exists('.husky/commit-msg')).toBe(true);
    expect(readJson(tree, 'package.json').devDependencies).toHaveProperty(
      '@commitlint/cli'
    );
  });

  it.each([
    [
      'options',
      {
        enableEslint: false,
        enableConventionalCommits: false,
        enableDetectSecrets: false,
      },
    ],
    [
      'legacy options',
      {
        enableEslintCheck: false,
        enableConventionalCommitsCheck: false,
        enableDetectSecretsCheck: false,
      },
    ],
  ])(
    'given every check is off by %s, when run, then no hook is installed',
    async (_name, options) => {
      const tree = app();

      await preCommitValidationGenerator(tree, options);

      expect(tree.exists('.husky/pre-commit')).toBe(false);
      expect(tree.exists('.husky/commit-msg')).toBe(false);
    }
  );

  it('given a generated hook, when its task runs, then the packages are installed', async () => {
    const task = await preCommitValidationGenerator(app(), {});

    await task();

    expect(execSync).toHaveBeenCalledWith(
      expect.stringContaining('install'),
      expect.anything()
    );
  });
});
