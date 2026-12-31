import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { discardNpmInstallation } from './discard-npm-installation';

describe('discardNpmInstallation', () => {
  let root: string;
  const nodeModules = () => join(root, 'node_modules');

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'discard-installation-'));
    mkdirSync(join(nodeModules(), 'minimatch'), { recursive: true });
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('given an npm installation, when discarded, then lockfile and packages are deleted', () => {
    writeFileSync(join(root, 'package-lock.json'), '{}');

    discardNpmInstallation(root);

    expect(existsSync(join(root, 'package-lock.json'))).toBe(false);
    expect(existsSync(nodeModules())).toBe(false);
  });

  it('given no npm lockfile, when discarded, then the packages stay', () => {
    discardNpmInstallation(root);

    expect(existsSync(nodeModules())).toBe(true);
  });
});
