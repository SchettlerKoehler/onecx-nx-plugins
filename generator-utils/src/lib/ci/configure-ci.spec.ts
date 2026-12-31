import { readJson, Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { parse } from 'yaml';

import { configureCi } from './configure-ci';

const read = (tree: Tree, path: string) => tree.read(path, 'utf8') as string;

describe('configureCi', () => {
  let tree: Tree;

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace();
    tree.write('README.md', '# Orders\n');
  });

  it('given none, when configured, then the tree stays unchanged', () => {
    const before = tree.listChanges().map((change) => change.path);

    configureCi(tree, { provider: 'none', framework: 'angular' });

    expect(tree.listChanges().map((change) => change.path)).toEqual(before);
    expect(read(tree, 'README.md')).toBe('# Orders\n');
  });

  it('given github, when configured, then the README keeps its text and names the secrets', () => {
    configureCi(tree, { provider: 'github', framework: 'angular' });

    expect(read(tree, 'README.md')).toMatch(
      /^# Orders\n\n## Continuous integration/
    );
    expect(read(tree, 'README.md')).toContain('`CI_PAT`');
    expect(read(tree, 'README.md')).toContain('`SONAR_TOKEN`');
  });

  it('given no README, when configured, then it starts with the CI section', () => {
    tree.delete('README.md');

    configureCi(tree, { provider: 'gitlab', framework: 'react' });

    expect(read(tree, 'README.md')).toMatch(/^## Continuous integration/);
  });

  it('given github for react, when configured, then Sonar does not index the test files', () => {
    configureCi(tree, { provider: 'github', framework: 'react' });

    const build = parse(read(tree, '.github/workflows/build.yml'));
    const pr = parse(read(tree, '.github/workflows/sonar-pr.yml'));
    expect(build.jobs.build.with.sonarExclusions).toContain(
      'src/**/*.test.tsx'
    );
    expect(pr.jobs.pr.with.sonarExclusions).toBe(
      build.jobs.build.with.sonarExclusions
    );
  });

  it('given github, when configured, then a fork pull request is not analysed next to the secrets', () => {
    configureCi(tree, { provider: 'github', framework: 'angular' });

    const pr = parse(read(tree, '.github/workflows/sonar-pr.yml'));
    expect(pr.jobs.pr.if).toBe(
      'github.event.workflow_run.head_repository.full_name == github.repository'
    );
  });

  it('given github for angular, when configured, then the shared Sonar defaults apply', () => {
    configureCi(tree, { provider: 'github', framework: 'angular' });

    const build = parse(read(tree, '.github/workflows/build.yml'));
    expect(build.jobs.build.with).toEqual({ cacheNodeModules: true });
  });

  it.each([
    ['github', 'react', 'vitest-sonar-reporter'],
  ] as const)(
    'given %s for %s, when configured, then %s is a dev dependency',
    (provider, framework, dependency) => {
      configureCi(tree, { provider, framework });

      expect(readJson(tree, 'package.json').devDependencies).toHaveProperty(
        dependency
      );
    }
  );

  it('given gitlab for angular, when configured, then no reporter package is added', () => {
    const before = readJson(tree, 'package.json').devDependencies;

    configureCi(tree, { provider: 'gitlab', framework: 'angular' });

    expect(readJson(tree, 'package.json').devDependencies).toEqual(before);
  });

  it.each(['.gitignore', '.gitignore.org'])(
    'given %s hides GitLab files, when gitlab is configured, then the pipeline is tracked',
    (file) => {
      tree.write(file, 'dist\n.gitlab*\nnode_modules\n');

      configureCi(tree, { provider: 'gitlab', framework: 'angular' });

      expect(read(tree, file)).toBe('dist\nnode_modules\n');
    }
  );
});
