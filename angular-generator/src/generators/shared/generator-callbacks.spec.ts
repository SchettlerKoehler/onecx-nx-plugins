/** @jest-environment node */
import { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { execSync } from 'child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import angularGenerator from '../angular/generator';
import featureGenerator from '../feature/generator';
import ngrxGenerator from '../ngrx/generator';
import presetGenerator from '../preset/generator';
import searchGenerator from '../search/generator';
import { featureOptions, searchOptions } from './generator-failures.test-utils';
import { organizeChangedImports } from './organize-imports';

jest.mock('child_process', () => ({
  ...jest.requireActual('child_process'),
  execSync: jest.fn(),
}));

jest.setTimeout(180_000);

it('given a changed file, when its imports are organized, then unused ones are removed and the rest sorted', () => {
  const tree = createTreeWithEmptyWorkspace();
  tree.write(
    'src/page.ts',
    "import { z } from './z';\nimport { unused, a } from './a';\n\nexport const page = [z, a];\n"
  );

  organizeChangedImports(tree);

  expect(tree.read('src/page.ts', 'utf8')).toBe(
    "import { a } from './a';\nimport { z } from './z';\n\nexport const page = [z, a];\n"
  );
});

describe('given a generated search page', () => {
  const npmConfig = ['npm_config_audit', 'npm_config_fund'];
  const saved = npmConfig.map((key) => [key, process.env[key]] as const);

  beforeEach(() => npmConfig.forEach((key) => delete process.env[key]));
  afterEach(() =>
    saved.forEach(([key, value]) => {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    })
  );

  it('when its task runs, then nothing is downloaded and installs skip audit and funding', async () => {
    const tree: Tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    await presetGenerator(tree, { name: 'example', flavor: 'ngrx' });
    await featureGenerator(tree, featureOptions('books'));
    const task = await searchGenerator(tree, searchOptions('books', 'Book'));
    const run = jest.mocked(execSync);
    run.mockClear();

    await task();

    const commands = run.mock.calls.map(([command]) => String(command));
    expect(commands).toContain('npm install');
    expect(commands.filter((c) => c.includes('npx --yes'))).toEqual([]);
    expect(process.env['npm_config_audit']).toBe('false');
    expect(process.env['npm_config_fund']).toBe('false');
  });
});

describe('given a workspace that npm already installed', () => {
  let root: string;
  let installs: { lockfile: boolean; nodeModules: boolean }[];
  const lockfile = () => join(root, 'package-lock.json');
  const nodeModules = () => join(root, 'node_modules');

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'generator-task-'));
    mkdirSync(join(nodeModules(), 'glob'), { recursive: true });
    writeFileSync(lockfile(), '{}');
    installs = [];
    jest.mocked(execSync).mockImplementation((command) => {
      if (String(command).startsWith('npm install')) {
        installs.push({
          lockfile: existsSync(lockfile()),
          nodeModules: existsSync(nodeModules()),
        });
      }
      return Buffer.from('');
    });
  });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
    jest.mocked(execSync).mockReset();
    jest.restoreAllMocks();
  });

  /** Runs the task of a generator against the installed workspace on disk. */
  async function runTask(
    generate: (tree: Tree) => Promise<() => unknown>
  ): Promise<void> {
    const tree: Tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    const task = await generate(tree);
    tree.root = root;
    await task();
  }

  it.each(['angular', 'ngrx', 'standalone-ngrx'])(
    'when the %s preset task installs, then lockfile and packages are deleted first',
    async (flavor) => {
      const print = jest.spyOn(console, 'log');

      await runTask((tree) =>
        presetGenerator(tree, { name: `preset-${flavor}`, flavor })
      );

      expect(installs[0]).toEqual({ lockfile: false, nodeModules: false });
      expect(print.mock.calls.join('\n')).not.toContain('then run npm install');
    }
  );

  it('when there is no lockfile, then the preset task keeps the installed packages', async () => {
    rmSync(lockfile());

    await runTask((tree) =>
      presetGenerator(tree, { name: 'no-lockfile', flavor: 'angular' })
    );

    expect(installs[0]).toEqual({ lockfile: false, nodeModules: true });
  });

  it.each([
    ['angular', angularGenerator],
    ['ngrx', ngrxGenerator],
  ])(
    'when the %s generator is run directly, then both are kept and the user is told how to apply the overrides',
    async (name, generator) => {
      const print = jest.spyOn(console, 'log');

      await runTask((tree) => generator(tree, { name: `direct-${name}` }));

      expect(installs[0]).toEqual({ lockfile: true, nodeModules: true });
      expect(print.mock.calls.join('\n')).toContain(
        'delete package-lock.json and node_modules, then run npm install'
      );
    }
  );
});
