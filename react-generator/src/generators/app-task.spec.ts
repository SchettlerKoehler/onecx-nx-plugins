/** @jest-environment node */
import { readJson, Tree, updateJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { execSync } from 'child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import presetGenerator from './preset/generator';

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

describe('preset', () => {
  it('given an unknown flavor, when run, then it is refused', async () => {
    await expect(
      presetGenerator(app(), { name: 'shop', flavor: 'vue' } as never)
    ).rejects.toContain('Unknown flavor: vue');
  });

  it('given a chatty run, when its task runs, then the app is installed and finished', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation();
    const task = await presetGenerator(app(), {
      name: 'shop',
      flavor: 'react',
      chatty: true,
    } as never);

    await task();

    expect(execSync).toHaveBeenCalledWith('npm run format', expect.anything());
    expect(log).toHaveBeenCalledWith('generate react ==> npm run format');
    log.mockRestore();
  });

  it('given the plugin as a dependency and own scripts, when run, then the plugin moves to the development dependencies and the scripts stay', async () => {
    const tree = app();
    updateJson(tree, 'package.json', (pkg) => ({
      ...pkg,
      scripts: { mine: 'echo' },
      dependencies: { '@onecx/react-generator': '1.0.0' },
    }));

    await presetGenerator(tree, { name: 'shop', flavor: 'react' });

    const pkg = readJson(tree, 'package.json');
    expect(pkg.dependencies).not.toHaveProperty('@onecx/react-generator');
    expect(pkg.devDependencies['@onecx/react-generator']).toBe('1.0.0');
    expect(pkg.scripts.mine).toBe('echo');
  });

  it('given packages installed before the overrides existed, when its task runs, then they and the lockfile are deleted before the install', async () => {
    const root = mkdtempSync(join(tmpdir(), 'react-preset-'));
    const lockfile = join(root, 'package-lock.json');
    mkdirSync(join(root, 'node_modules'));
    writeFileSync(lockfile, '{}');
    const tree = app();
    const task = await presetGenerator(tree, { name: 'shop', flavor: 'react' });
    tree.root = root;

    await task();

    expect(existsSync(lockfile)).toBe(false);
    expect(existsSync(join(root, 'node_modules'))).toBe(false);
    rmSync(root, { recursive: true, force: true });
  });
});
