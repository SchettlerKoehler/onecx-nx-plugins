/** @jest-environment node */
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { execSync } from 'child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { finishApp } from './finish-app';

jest.mock('child_process', () => ({ execSync: jest.fn() }));

describe('finishApp', () => {
  let root: string;
  const ran = () =>
    jest.mocked(execSync).mock.calls.map(([command]) => command);
  const finish = () =>
    finishApp(
      Object.assign(createTreeWithEmptyWorkspace(), { root }),
      jest.fn(),
      jest.fn()
    );

  beforeEach(() => {
    jest.mocked(execSync).mockClear();
    root = mkdtempSync(join(tmpdir(), 'finish-app-'));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('given an npm workspace, when finished, then the lockfile is completed last', async () => {
    writeFileSync(join(root, 'package-lock.json'), '{}');

    await finish();

    expect(ran()).toEqual([
      'npm run apigen ',
      'npm run format',
      'npm install --legacy-peer-deps=false',
    ]);
  });

  it('given no package-lock.json, when finished, then npm is not asked to install', async () => {
    await finish();

    expect(ran()).toEqual(['npm run apigen ', 'npm run format']);
  });
});

describe('finishApp clean-up', () => {
  beforeEach(() => jest.mocked(execSync).mockClear());

  it('given leftovers of the Nx generator, when finished, then they are removed and .gitignore is restored', async () => {
    const tree = createTreeWithEmptyWorkspace();
    tree.write('.vscode/settings.json', '{}');
    tree.write('.gitignore.org', '');

    await finishApp(tree, jest.fn(), jest.fn());

    expect(
      jest.mocked(execSync).mock.calls.map(([command]) => command)
    ).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^rm -rf .*\.vscode/),
        'mv -f .gitignore.org .gitignore',
      ])
    );
  });
});
