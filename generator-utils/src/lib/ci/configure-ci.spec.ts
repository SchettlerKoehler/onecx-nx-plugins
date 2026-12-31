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

  it.each([['github', 'react', 'vitest-sonar-reporter']] as const)(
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

  describe('given an application with mutation testing', () => {
    beforeEach(() => {
      tree.write('stryker.config.mjs', 'export default {}\n');
    });

    const job = (path: string, name: string) =>
      parse(read(tree, path), { logLevel: 'error' })[name];

    it('when github is configured, then pull requests are checked and every night reports, without secrets', () => {
      configureCi(tree, { provider: 'github', framework: 'react' });

      const pr = '.github/workflows/mutation-pr.yml';
      const nightly = '.github/workflows/mutation-nightly.yml';
      expect(job(pr, 'jobs').mutation.name).toBe('mutation-check');
      expect(job(pr, 'permissions')).toEqual({ contents: 'read' });
      expect(job(nightly, 'on')).toHaveProperty('schedule');
      expect(read(tree, pr) + read(tree, nightly)).not.toContain('secrets.');
      expect(read(tree, 'README.md')).toContain('`mutation-check`');
    });

    it('when gitlab is configured, then a schedule publishes nothing and runs only the mutation tests', () => {
      configureCi(tree, { provider: 'gitlab', framework: 'react' });

      const pipeline = parse(read(tree, '.gitlab-ci.yml'), {
        logLevel: 'error',
      });
      expect(pipeline.workflow.rules[0]).toEqual({
        if: '$CI_PIPELINE_SOURCE == "schedule"',
        variables: { PUBLISH: 'false' },
      });
      const jobs = Object.keys(pipeline).filter(
        (name) =>
          !name.startsWith('.') &&
          !['workflow', 'stages', 'variables'].includes(name)
      );
      const scheduled = jobs.filter(
        (name) =>
          !JSON.stringify(pipeline[name].rules).includes('not-scheduled')
      );
      expect(scheduled).toEqual([
        'release',
        'mutation-check',
        'mutation-scheduled',
      ]);
      expect(pipeline.release.rules).toEqual([
        { if: '$CI_COMMIT_TAG && $CI_PIPELINE_SOURCE != "schedule"' },
      ]);
      expect(pipeline['mutation-check'].rules).toEqual([
        { if: '$CI_PIPELINE_SOURCE == "merge_request_event"' },
      ]);
      expect(pipeline['mutation-scheduled'].rules).toEqual([
        { if: '$CI_PIPELINE_SOURCE == "schedule"' },
      ]);
      expect(read(tree, 'README.md')).toContain('Pipeline schedules');
    });
  });

  it.each(['github', 'gitlab'] as const)(
    'given no mutation testing, when %s is configured, then there are no mutation jobs',
    (provider) => {
      configureCi(tree, { provider, framework: 'angular' });

      expect(tree.exists('.github/workflows/mutation-pr.yml')).toBe(false);
      expect(read(tree, 'README.md')).not.toContain('Mutation testing');
      expect(tree.read('.gitlab-ci.yml', 'utf8') ?? '').not.toContain(
        'mutation'
      );
    }
  );
});
