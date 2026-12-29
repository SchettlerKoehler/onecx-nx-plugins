/** @jest-environment node */
import { execFileSync } from 'child_process';
import { existsSync, readFileSync, renameSync, rmSync } from 'fs';
import { dirname, join } from 'path';
import {
  entries,
  folder,
  generates,
  nx,
  read,
  useEmptyFolder,
  write,
} from './current-folder.test-utils';
import { main } from './index';

jest.mock('create-nx-workspace', () => ({ createWorkspace: jest.fn() }));
jest.mock('create-nx-workspace-react', () => ({ createWorkspace: jest.fn() }));
jest.mock('child_process', () => ({ execFileSync: jest.fn() }));
/** Real file system; renaming and deleting can be made to fail like on Windows. */
jest.mock('fs', () => {
  const actual = jest.requireActual('fs');
  return {
    ...actual,
    renameSync: jest.fn(actual.renameSync),
    rmSync: jest.fn(actual.rmSync),
  };
});

const actualFs = jest.requireActual<typeof import('fs')>('fs');
const rename = renameSync as jest.Mock;
const remove = rmSync as jest.Mock;

beforeEach(() => {
  jest.resetAllMocks();
  rename.mockImplementation(actualFs.renameSync);
  remove.mockImplementation(actualFs.rmSync);
});
useEmptyFolder();

describe('failed creation in the current folder', () => {
  beforeEach(() =>
    write(folder, { '.gitignore': 'mine\n', 'README.md': 'mine\n' })
  );

  it('given a failing generation, when it stops halfway, then the folder is as before', async () => {
    nx.mockImplementation(async (preset: string, options: { name: string }) => {
      await generates()(preset, options);
      throw new Error('preset failed');
    });

    const creation = main(['ngrx', 'orders', '--directory=.']);

    await expect(creation).rejects.toThrow('preset failed');
    expect(entries()).toEqual(['.gitignore', 'README.md']);
    expect(read('README.md')).toBe('mine\n');
    expect(process.cwd()).toBe(folder);
    expect(execFileSync).not.toHaveBeenCalled();
  });
});

/** Top-level entries that are moved up: GENERATED without .nx, LICENSE and nested paths. */
const MOVED_ENTRIES = 7;

/** Fails the last generated entry, whatever the order of the folder listing. */
const failLastMove = (alsoFails: (from: string, to: string) => boolean) => {
  let moves = 0;
  rename.mockImplementation((from: string, to: string) => {
    const isGenerated = dirname(to) === folder && !from.includes('.previous');
    if (isGenerated) moves += 1;
    if ((isGenerated && moves === MOVED_ENTRIES) || alsoFails(from, to)) {
      throw new Error(`EPERM ${to}`);
    }
    actualFs.renameSync(from, to);
  });
};
const temporaryFolder = () =>
  join(
    folder,
    entries().find((entry) => entry.startsWith('create-workspace-tmp-')) ?? '-'
  );

describe('failed move into the current folder', () => {
  beforeEach(() =>
    write(folder, {
      '.gitignore': 'mine\n',
      'README.md': 'my readme\n',
      LICENSE: 'my license',
    })
  );

  it('given the last entry cannot be moved, when moving, then the folder is as before', async () => {
    failLastMove(() => false);

    const creation = main(['ngrx', 'orders', '--directory=.']);

    await expect(creation).rejects.toThrow('EPERM');
    expect(rename).toHaveBeenCalledWith(
      expect.any(String),
      join(folder, 'README.md')
    );
    expect(entries()).toEqual(['.gitignore', 'LICENSE', 'README.md']);
    expect(read('.gitignore')).toBe('mine\n');
    expect(read('README.md')).toBe('my readme\n');
  });

  it('given moved files cannot be taken back, when restoring, then previous files return and nothing is deleted', async () => {
    failLastMove(
      (from, to) => dirname(from) === folder && !to.includes('.previous')
    );

    const creation = main(['ngrx', 'orders', '--directory=.']);

    await expect(creation).rejects.toThrow(
      /could not be fully restored.*create-workspace-tmp-/
    );
    expect(read('.gitignore')).toBe('mine\n');
    expect(read('README.md')).toBe('my readme\n');
    expect(existsSync(temporaryFolder())).toBe(true);
  });

  it('given a previous file cannot be restored, when restoring, then it stays in the named folder', async () => {
    failLastMove((from) => from.endsWith(join('.previous', 'README.md')));

    const creation = main(['ngrx', 'orders', '--directory=.']);

    await expect(creation).rejects.toThrow('could not be fully restored');
    expect(
      readFileSync(join(temporaryFolder(), '.previous/README.md'), 'utf-8')
    ).toBe('my readme\n');
    expect(read('.gitignore')).toBe('mine\n');
  });
});

describe('temporary folder that cannot be deleted', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    remove.mockImplementation((path: string, options: object) => {
      if (
        path.startsWith(join(folder, 'create-workspace-tmp-')) &&
        dirname(path) === folder
      ) {
        throw new Error('EBUSY');
      }
      actualFs.rmSync(path, options);
    });
  });

  it('given a failed generation, when cleaning up fails, then the generation error is reported', async () => {
    nx.mockRejectedValue(new Error('preset failed'));

    const creation = main(['ngrx', 'orders', '--directory=.']);

    await expect(creation).rejects.toThrow('preset failed');
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('please delete it yourself: EBUSY')
    );
  });

  it('given a successful creation, when cleaning up fails, then the workspace is still finished', async () => {
    await main(['ngrx', 'orders', '--directory=.']);

    expect(execFileSync).toHaveBeenLastCalledWith('npm', ['run', 'prepare'], {
      cwd: folder,
      stdio: 'inherit',
    });
  });
});
