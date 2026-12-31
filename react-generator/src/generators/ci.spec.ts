/** @jest-environment node */
import { readJson, Tree, visitNotIgnoredFiles } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { parse } from 'yaml';

import presetGenerator from './preset/generator';

jest.mock('enquirer', () => ({
  prompt: jest.fn().mockRejectedValue(new Error('prompted the user')),
}));

jest.setTimeout(300_000);

const argv = process.argv;
beforeEach(() => {
  process.argv = ['node', 'nx', '--non-interactive'];
});
afterAll(() => {
  process.argv = argv;
});

const read = (tree: Tree, path: string) => tree.read(path, 'utf8') as string;

async function createApp(ci?: string): Promise<Tree> {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await presetGenerator(tree, {
    name: 'orders',
    flavor: 'react',
    ci: ci as never,
  });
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

describe('react application CI', () => {
  it('given no ci option, when generated, then no CI files or report settings are added', async () => {
    const tree = await createApp();

    expect(ciFiles(tree)).toEqual([]);
    expect(read(tree, 'vite.config.ts')).not.toContain(
      'reports/sonarqube_report.xml'
    );
    expect(read(tree, 'vite.config.ts')).not.toContain('reports/junit.xml');
    expect(read(tree, 'README.md')).not.toContain('Continuous integration');
    expect(missingScripts(tree, ['test:mutation'])).toEqual([]);
    expect(tree.exists('stryker.config.mjs')).toBe(true);
    expect(tree.exists('tools/mutation-scope.cjs')).toBe(true);
  });

  it('given github, when generated, then what the shared workflows need exists', async () => {
    const tree = await createApp('github');

    expect(ciFiles(tree)).toContain('.github/workflows/build-pr.yml');
    expect(missingScripts(tree, ['lint', 'build', 'test:ci'])).toEqual([]);
    expect(tree.exists('Dockerfile')).toBe(true);
    expect(tree.exists('helm/Chart.yaml')).toBe(true);
    expect(read(tree, 'vite.config.ts')).toContain(
      'reports/sonarqube_report.xml'
    );
    expect(read(tree, 'vite.config.ts')).toContain(
      "reportsDirectory: 'reports/coverage'"
    );
    expect(readJson(tree, 'package.json').devDependencies).toHaveProperty(
      'vitest-sonar-reporter'
    );
  });

  it('given github, when generated, then mutation testing runs on pull requests and every night', async () => {
    const tree = await createApp('github');

    expect(ciFiles(tree)).toEqual(
      expect.arrayContaining([
        '.github/workflows/mutation-pr.yml',
        '.github/workflows/mutation-nightly.yml',
      ])
    );
  });

  it('given gitlab, when generated, then the pipeline finds its scripts and reports', async () => {
    const tree = await createApp('gitlab');

    const pipeline = read(tree, '.gitlab-ci.yml');
    const scripts = [...pipeline.matchAll(/npm run (\S+)/g)].map((m) => m[1]);
    expect(
      parse(pipeline, { logLevel: 'error' }).test.artifacts.reports.junit
    ).toBe('reports/junit.xml');
    expect(scripts).toEqual(['lint', 'test:ci', 'build', 'test:mutation']);
    expect(missingScripts(tree, scripts)).toEqual([]);
    expect(read(tree, 'vite.config.ts')).toContain('reports/junit.xml');
    expect(read(tree, 'README.md')).toContain('Docker-in-Docker');
  });

  it('given an unknown ci value, when generated, then nothing is written', async () => {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    const before = tree.listChanges();

    const generation = presetGenerator(tree, {
      name: 'orders',
      flavor: 'react',
      ci: 'jenkins' as never,
    });

    await expect(generation).rejects.toThrow('Invalid value "jenkins" for ci');
    expect(tree.listChanges()).toEqual(before);
  });
});
