/** @jest-environment node */
import { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { execSync } from 'child_process';
import featureGenerator from '../feature/generator';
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

it('given a search was generated, when its task runs, then nothing is downloaded and installs skip audit and funding', async () => {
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
