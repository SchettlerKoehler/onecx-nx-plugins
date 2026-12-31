/** @jest-environment node */
import { readJson, Tree, visitNotIgnoredFiles } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { parse } from 'yaml';

import presetGenerator from '../preset/generator';
import ngrxGenerator from '../ngrx/generator';

jest.setTimeout(300_000);

const argv = process.argv;
beforeEach(() => {
  process.argv = ['node', 'nx', '--non-interactive'];
});
afterAll(() => {
  process.argv = argv;
});

const read = (tree: Tree, path: string) => tree.read(path, 'utf8') as string;

async function createApp(flavor: string, ci?: string): Promise<Tree> {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await presetGenerator(tree, { name: 'orders', flavor, ci: ci as never });
  return tree;
}

function ciFiles(tree: Tree): string[] {
  const files: string[] = [];
  visitNotIgnoredFiles(tree, '', (path) => files.push(path));
  return files.filter((path) =>
    /^(\.github\/(workflows|dependabot)|\.gitlab-ci|sonar-project)/.test(path)
  );
}

/** The `npm run` scripts that are called but not defined by the application. */
function missingScripts(tree: Tree, scripts: string[]): string[] {
  const defined = readJson(tree, 'package.json').scripts;
  return scripts.filter((script) => !defined[script]);
}

describe.each(['angular', 'ngrx', 'standalone-ngrx'])(
  '%s application CI',
  (flavor) => {
    it('given no ci option, when generated, then no CI files are added', async () => {
      const tree = await createApp(flavor);

      expect(ciFiles(tree)).toEqual([]);
      expect(tree.read('README.md', 'utf8') ?? '').not.toContain(
        'Continuous integration'
      );
      expect(missingScripts(tree, ['test:mutation'])).toEqual([]);
      expect(read(tree, 'tools/mutation-scope.cjs')).toContain(
        "VITEST_CONFIG: 'vitest.config.mts'"
      );
      expect(tree.exists('src/mutation-anchor.spec.ts')).toBe(true);
    });

    it('given github, when generated, then what the shared workflows need exists', async () => {
      const tree = await createApp(flavor, 'github');

      expect(ciFiles(tree)).toContain('.github/workflows/build-pr.yml');
      expect(missingScripts(tree, ['lint', 'build', 'test:ci'])).toEqual([]);
      expect(tree.exists('Dockerfile')).toBe(true);
      expect(tree.exists('helm/Chart.yaml')).toBe(true);
      expect(ciFiles(tree)).toEqual(
        expect.arrayContaining([
          '.github/workflows/mutation-pr.yml',
          '.github/workflows/mutation-nightly.yml',
        ])
      );
      expect(read(tree, 'vitest.config.mts')).toContain(
        "outputFile: 'reports/sonarqube_report.xml'"
      );
      expect(read(tree, 'vitest.config.mts')).toContain("'lcov'");
    });

    it('given gitlab, when generated, then the pipeline finds its scripts and reports', async () => {
      const tree = await createApp(flavor, 'gitlab');

      const pipeline = read(tree, '.gitlab-ci.yml');
      const scripts = [...pipeline.matchAll(/npm run (\S+)/g)].map((m) => m[1]);
      expect(
        parse(pipeline, { logLevel: 'error' }).test.artifacts.reports.junit
      ).toBe('reports/junit.xml');
      expect(scripts).toEqual(['lint', 'test:ci', 'build', 'test:mutation']);
      expect(missingScripts(tree, scripts)).toEqual([]);
      expect(read(tree, 'vitest.config.mts')).toContain(
        "['junit', { outputFile: 'reports/junit.xml' }]"
      );
      expect(read(tree, 'vitest.config.mts')).toContain("'cobertura'");
      expect(read(tree, '.gitignore.org')).not.toContain('.gitlab');
    });

    it('given an unknown ci value, when generated, then nothing is written', async () => {
      const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
      const before = tree.listChanges();

      const generation = presetGenerator(tree, {
        name: 'orders',
        flavor,
        ci: 'jenkins' as never,
      });

      await expect(generation).rejects.toThrow(
        'Invalid value "jenkins" for ci'
      );
      expect(tree.listChanges()).toEqual(before);
    });
  }
);

describe('ngrx on an existing application', () => {
  it('given a ci provider, when NgRx is added, then it is refused before writing', async () => {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    const before = tree.listChanges();

    const generation = ngrxGenerator(tree, {
      name: 'orders',
      ci: 'github',
      skipInitAngular: true,
    });

    await expect(generation).rejects.toThrow('only supported for a new');
    expect(tree.listChanges()).toEqual(before);
  });
});
