/** @jest-environment node */
import { installPackagesTask, readJson, Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import preCommitValidationGenerator from './generator';

jest.mock('@nx/devkit', () => ({
  ...jest.requireActual('@nx/devkit'),
  installPackagesTask: jest.fn(),
}));

function workspace(): Tree {
  return createTreeWithEmptyWorkspace({ formatter: 'prettier' });
}

beforeEach(() =>
  jest.spyOn(console, 'log').mockImplementation(() => undefined)
);
afterEach(() => jest.restoreAllMocks());

describe('given every check enabled by default', () => {
  it('when generated, then lint, commit message and secret checks are installed', async () => {
    const tree = workspace();

    await preCommitValidationGenerator(tree, {});

    expect(tree.exists('.stylelintrc.json')).toBe(true);
    expect(tree.exists('.husky/commit-msg')).toBe(true);
    expect(tree.read('.husky/pre-commit', 'utf8')).toContain('secrets:check');
    expect(readJson(tree, 'package.json').devDependencies).toHaveProperty(
      '@commitlint/cli'
    );
  });

  it('when the returned task runs, then the packages are installed', async () => {
    const tree = workspace();

    const task = await preCommitValidationGenerator(tree, {});
    task();

    expect(installPackagesTask).toHaveBeenCalledWith(tree);
  });
});

describe('given options passed as null', () => {
  it('when generated, then the checks stay enabled', async () => {
    const tree = workspace();

    await preCommitValidationGenerator(tree, {
      enableEslintCheck: null as unknown as boolean,
      enableConventionalCommits: false,
      enableDetectSecretsCheck: null as unknown as boolean,
    });

    expect(tree.read('.husky/pre-commit', 'utf8')).toContain('secrets:check');
  });
});

describe('given the legacy option names', () => {
  it('when every check is declined, then nothing is installed', async () => {
    const tree = workspace();

    await preCommitValidationGenerator(tree, {
      enableEslintCheck: false,
      enableConventionalCommitsCheck: false,
      enableDetectSecretsCheck: false,
    });

    expect(tree.exists('.husky/commit-msg')).toBe(false);
    expect(tree.exists('.husky/pre-commit')).toBe(false);
    expect(tree.exists('.stylelintrc.json')).toBe(false);
  });
});
