/** @jest-environment node */
import { readJson, Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { execFileSync } from 'child_process';

import {
  configureMutationTesting,
  configureMutationTestingAndCi,
} from './configure-mutation-testing';
import { temporaryDirectory, write } from './mutation.test-utils';

const read = (tree: Tree, path: string) => tree.read(path, 'utf8') as string;

describe('configureMutationTesting', () => {
  let tree: Tree;

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace();
  });

  it('given a new application, when configured, then it can run the mutation tests', () => {
    tree.write('README.md', '# Orders\n');

    configureMutationTesting(tree, 'react');

    expect(read(tree, 'README.md')).toMatch(/^# Orders\n\n## Mutation testing/);
    const pkg = readJson(tree, 'package.json');
    expect(pkg.scripts['test:mutation']).toBe('stryker run');
    expect(Object.keys(pkg.devDependencies)).toEqual(
      expect.arrayContaining([
        '@stryker-mutator/core',
        '@stryker-mutator/vitest-runner',
      ])
    );
    expect(read(tree, 'tools/mutation-accepted.json').trim()).toBe('[]');
    expect(tree.exists('tools/mutation.cjs')).toBe(true);
  });

  it('given ignore files, when configured, then the copy of Stryker is ignored', () => {
    tree.write('.gitignore.org', 'dist\n');
    tree.write('.prettierignore', 'dist');

    configureMutationTesting(tree, 'react');

    expect(read(tree, '.gitignore.org')).toBe('dist\n\n.stryker-tmp\n');
    expect(read(tree, '.prettierignore')).toBe('dist\n\n.stryker-tmp\n');
  });

  it('given no README, when configured, then it starts with the section', () => {
    tree.delete('README.md');

    configureMutationTesting(tree, 'angular');

    expect(read(tree, 'README.md')).toMatch(/^## Mutation testing/);
  });

  it('given a CI provider, when configured with the CI, then the pipeline runs the mutation tests', () => {
    configureMutationTestingAndCi(tree, {
      provider: 'github',
      framework: 'react',
    });

    expect(tree.exists('.github/workflows/mutation-pr.yml')).toBe(true);
  });

  const REACT_APPLICATION = {
    framework: 'react' as const,
    vitestConfig: 'vite.config.ts',
    anchorTest: 'src/mutation-anchor.test.ts',
    mutate: [
      'src/**/*.{ts,tsx}',
      '!src/**/*{.test,.spec,.d}.{ts,tsx}',
      '!src/main.tsx',
      '!src/bootstrap.ts',
      '!src/setupTests.ts',
      '!src/api/generated/**',
    ],
  };
  const ANGULAR_APPLICATION = {
    framework: 'angular' as const,
    vitestConfig: 'vitest.config.mts',
    anchorTest: 'src/mutation-anchor.spec.ts',
    mutate: [
      'src/**/*.ts',
      '!src/**/*{.spec,.harness,.test-*,-test-*,.d}.ts',
      '!src/main.ts',
      '!src/bootstrap.ts',
      '!src/test-setup.ts',
      '!src/environments/environment.prod.ts',
      '!src/app/shared/generated/**',
      '!src/app/testing/**',
    ],
  };

  it.each([REACT_APPLICATION, ANGULAR_APPLICATION])(
    'given a $framework application, when Stryker loads its configuration, then only hand-written sources are mutated',
    ({ framework, vitestConfig, anchorTest, mutate }) => {
      configureMutationTesting(tree, framework);
      const files = ['stryker.config.mjs', 'tools/mutation-scope.cjs'];
      const project = temporaryDirectory();
      write(Object.fromEntries(files.map((file) => [file, read(tree, file)])));

      const config = JSON.parse(
        execFileSync(
          process.execPath,
          [
            '--input-type=module',
            '-e',
            "const { default: c } = await import('./stryker.config.mjs'); console.log(JSON.stringify(c))",
          ],
          { encoding: 'utf8' }
        )
      );
      project.remove();

      expect(config.vitest.configFile).toBe(vitestConfig);
      expect(config.mutate).toEqual(mutate);
      expect(tree.exists(anchorTest)).toBe(true);
    }
  );
});
