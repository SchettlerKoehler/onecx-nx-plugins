/** @jest-environment node */
import { readJson, Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { execSync } from 'child_process';
import angularGenerator from '../angular/generator';
import ngrxGenerator from '../ngrx/generator';
import presetGenerator from '../preset/generator';

jest.mock('child_process', () => ({
  ...jest.requireActual('child_process'),
  execSync: jest.fn(),
}));

function workspace(): Tree {
  return createTreeWithEmptyWorkspace({ formatter: 'prettier' });
}

let log: jest.SpyInstance;

beforeEach(() => {
  jest.mocked(execSync).mockReset();
  log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('given an unknown flavor', () => {
  it('when the preset runs, then it is named in the error', async () => {
    const generation = presetGenerator(workspace(), {
      name: 'example',
      flavor: 'vue',
    });

    await expect(generation).rejects.toBe('Unknown flavor: vue');
  });
});

describe('given an application that already has app reducers', () => {
  it('when the Angular generator runs, then they are kept', async () => {
    const tree = workspace();
    tree.write('src/app/app.reducers.ts', '// own reducers\n');

    await angularGenerator(tree, { name: 'example' });

    expect(tree.read('src/app/app.reducers.ts', 'utf8')).toBe(
      '// own reducers\n'
    );
    expect(tree.exists('src/app/app.state.ts')).toBe(true);
  });
});

describe('given a chatty run', () => {
  it('when the NgRx generator and its task run, then every step is reported', async () => {
    const tree = workspace();

    const task = await ngrxGenerator(tree, { name: 'example', chatty: true });
    await task();

    const output = log.mock.calls.join('\n');
    expect(output).toContain('generate ngrx ==> generate Angular app');
    expect(output).toContain('generate angular ==> npm run apigen');
  });
});

describe('given an existing application without NgRx', () => {
  async function existingApplication(): Promise<Tree> {
    const tree = workspace();
    await angularGenerator(tree, { name: 'existing' });
    return tree;
  }

  it('when NgRx is added, then the changed files are formatted and packages installed', async () => {
    const tree = await existingApplication();

    const task = await ngrxGenerator(tree, {
      name: 'existing',
      skipInitAngular: true,
    });
    await task();

    const commands = jest
      .mocked(execSync)
      .mock.calls.map(([command]) => String(command));
    expect(commands[0]).toMatch(/^npx prettier --write .*app\.reducers\.ts/);
    expect(commands).toContain('npm install');
    expect(readJson(tree, 'package.json').dependencies).toHaveProperty(
      '@ngrx/store'
    );
  });
});
