/** @jest-environment node */
import { readJson, Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { execSync } from 'child_process';

import reactGenerator from './react/generator';
import featureGenerator from './feature/generator';
import detailsGenerator from './detail/generator';
import pageGenerator from './page/generator';
import searchGenerator from './search/generator';

jest.mock('child_process', () => ({
  ...jest.requireActual('child_process'),
  execSync: jest.fn(),
}));

jest.setTimeout(300_000);

const argv = process.argv;
beforeEach(() => {
  process.argv = ['node', 'nx', '--non-interactive'];
  jest.mocked(execSync).mockClear();
});
afterAll(() => {
  process.argv = argv;
});

async function createApp(): Promise<Tree> {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await reactGenerator(tree, { name: 'shop' });
  return tree;
}

/** Commands the callback of a generator runs, without package installation. */
function commands(callback: () => unknown): string[] {
  jest.mocked(execSync).mockClear();
  callback();
  return jest
    .mocked(execSync)
    .mock.calls.map(([command]) => String(command))
    .filter((command) => !/npm (install|--version)/.test(command));
}

const page = (tree: Tree) =>
  pageGenerator(tree, {
    featureName: 'book',
    pageName: 'Summary',
    pageTitle: 'Summary',
  });

/**
 * The tree as it is after committing: nothing is changed yet and the client is
 * generated, so only what a later generator writes counts as a change.
 */
function committedState(tree: Tree): Tree {
  const committed = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  tree
    .listChanges()
    .forEach((change) =>
      committed.write(change.path, change.content as Buffer)
    );
  committed.write('src/api/generated/api.ts', '');
  const before = new Map(
    committed.listChanges().map((change) => [change.path, change.content])
  );
  const state = Object.create(committed) as Tree;
  state.listChanges = () =>
    committed
      .listChanges()
      .filter((change) => before.get(change.path) !== change.content);
  return state;
}

describe('steps after generation', () => {
  it('given a changed contract, when a feature is added, then the client is generated and local tools format it', async () => {
    const tree = await createApp();

    const run = commands(
      await featureGenerator(tree, { name: 'book' } as never)
    );

    expect(run).toEqual([
      'npm run apigen',
      expect.stringMatching(/^npx --no -- organize-imports-cli src\//),
      expect.stringMatching(/^npx --no -- prettier --write src\//),
    ]);
    expect(readJson(tree, 'package.json').devDependencies).toMatchObject({
      'organize-imports-cli': '1.0.3',
    });
  });

  it('given an unchanged contract and a generated client, when a page is added, then apigen does not run', async () => {
    const tree = await createApp();
    await featureGenerator(tree, { name: 'book' } as never);
    const unchanged = committedState(tree);

    const run = commands(await page(unchanged));

    expect(run).not.toContain('npm run apigen');
    expect(run[0]).toMatch(/^npx --no -- organize-imports-cli src\//);
  });

  it('given a generated client, when a search changes the contract, then the client is generated again', async () => {
    const tree = await createApp();
    await featureGenerator(tree, { name: 'book' } as never);
    const committed = committedState(tree);

    const run = commands(
      await searchGenerator(committed, { featureName: 'book' } as never)
    );

    expect(run[0]).toBe('npm run apigen');
  });

  it('given a generated client, when details change the contract, then the client is generated again', async () => {
    const tree = await createApp();
    await featureGenerator(tree, { name: 'book' } as never);
    const committed = committedState(tree);

    const run = commands(
      await detailsGenerator(committed, { featureName: 'book' } as never)
    );

    expect(run[0]).toBe('npm run apigen');
  });
});
