/** @jest-environment node */
import { createWorkspace } from 'create-nx-workspace';
import { createWorkspace as createReactWorkspace } from 'create-nx-workspace-react';
import { execFileSync } from 'child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { main } from './index';

jest.mock('create-nx-workspace', () => ({ createWorkspace: jest.fn() }));
jest.mock('create-nx-workspace-react', () => ({ createWorkspace: jest.fn() }));
jest.mock('child_process', () => ({ execFileSync: jest.fn() }));

const GENERATED = {
  'package.json': '{"name":"orders"}',
  '.editorconfig': 'root = true',
  '.gitignore': 'node_modules\ndist\n',
  '.gitattributes': 'generated attributes',
  LICENSE: 'generated license',
  'README.md': '# orders\n\n',
  'apps/orders-ui/project.json': '{"name":"orders-ui"}',
  'node_modules/tool/cli.js': 'cli',
  '.nx/workspace-data/graph.json': '{}',
};

const nx = createWorkspace as jest.Mock;
const reactNx = createReactWorkspace as jest.Mock;
const originalDirectory = process.cwd();
let folder: string;

const write = (root: string, files: Record<string, string>) =>
  Object.entries(files).forEach(([file, content]) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  });
const read = (file: string) => readFileSync(join(folder, file), 'utf-8');
const entries = () => readdirSync(folder).sort();

/** Stands for create-nx-workspace, which writes into a folder named after the workspace. */
const generates =
  (files: Record<string, string> = GENERATED) =>
  async (_preset: string, options: { name: string }) => {
    const directory = join(process.cwd(), options.name);
    write(directory, files);
    return { directory };
  };

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
  folder = realpathSync(mkdtempSync(join(tmpdir(), 'current-folder-')));
  process.chdir(folder);
  nx.mockImplementation(generates());
  reactNx.mockImplementation(generates());
});

afterEach(() => {
  process.chdir(originalDirectory);
  rmSync(folder, { recursive: true, force: true });
});

describe('workspace in the current folder', () => {
  it.each([
    ['angular', createWorkspace],
    ['ngrx', createWorkspace],
    ['standalone-ngrx', createWorkspace],
    ['react', createReactWorkspace],
  ])(
    'given an empty folder, when %s is created with --directory=., then the files are directly in it',
    async (flavor, create) => {
      await main([flavor, 'orders', '--directory=.']);

      expect(entries()).toEqual([
        '.editorconfig',
        '.gitattributes',
        '.gitignore',
        'LICENSE',
        'README.md',
        'apps',
        'node_modules',
        'package.json',
      ]);
      expect(read('apps/orders-ui/project.json')).toContain('orders-ui');
      expect(create).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ name: 'orders', skipGit: true })
      );
    }
  );

  it('given the separated form, when the workspace is created, then it is in the folder', async () => {
    await main(['ngrx', 'orders', '--directory', '.']);

    expect(read('package.json')).toBe('{"name":"orders"}');
  });

  it('given installed packages with relative links, when moved, then the links still resolve', async () => {
    nx.mockImplementation(async (preset: string, options: { name: string }) => {
      const result = await generates()(preset, options);
      mkdirSync(join(result.directory, 'node_modules/.bin'));
      symlinkSync(
        '../tool/cli.js',
        join(result.directory, 'node_modules/.bin/tool')
      );
      return result;
    });

    await main(['ngrx', 'orders', '--directory=.']);

    expect(read('node_modules/.bin/tool')).toBe('cli');
  });

  it('given a folder without .git, when created, then it gets a repository and the hooks', async () => {
    await main(['ngrx', 'orders', '--directory=.']);

    expect(execFileSync).toHaveBeenCalledWith('git', ['init', '-b', 'main'], {
      cwd: folder,
      stdio: 'inherit',
    });
    expect(execFileSync).toHaveBeenLastCalledWith('npm', ['run', 'prepare'], {
      cwd: folder,
      stdio: 'inherit',
    });
  });

  it('given a repository, when created, then it is kept and not initialised again', async () => {
    write(folder, { '.git/HEAD': 'ref: refs/heads/trunk' });
    jest.mocked(execFileSync).mockReturnValue(`${folder}\n`);

    await main(['ngrx', 'orders', '--directory=.']);

    expect(read('.git/HEAD')).toBe('ref: refs/heads/trunk');
    expect(execFileSync).not.toHaveBeenCalledWith(
      'git',
      expect.arrayContaining(['init']),
      expect.anything()
    );
  });

  it('given existing files, when created, then license and attributes are kept and the others combined', async () => {
    write(folder, {
      LICENSE: 'my license',
      '.gitattributes': 'my attributes',
      '.gitignore': '# mine\r\ndist\r\n*.local\r\n!keep.local\r\n',
      'README.md': 'Hello from before\n',
    });

    await main(['ngrx', 'orders', '--directory=.']);

    expect(read('LICENSE')).toBe('my license');
    expect(read('.gitattributes')).toBe('my attributes');
    expect(read('.gitignore')).toBe(
      'node_modules\ndist\n\n# mine\n*.local\n!keep.local\n'
    );
    expect(read('README.md')).toBe('# orders\n\nHello from before\n');
  });

  it('given a preset without README and .gitignore, when created, then the existing ones stay', async () => {
    write(folder, { '.gitignore': 'mine\n', 'README.md': 'mine\n' });
    nx.mockImplementation(generates({ 'package.json': '{}' }));

    await main(['ngrx', 'orders', '--directory=.']);

    expect(read('.gitignore')).toBe('mine\n');
    expect(read('README.md')).toBe('mine\n');
  });

  it.each([undefined, 'true'])(
    'given NX_DAEMON=%s, when created, then no daemon runs during generation and the value is restored',
    async (value) => {
      const daemons: (string | undefined)[] = [];
      nx.mockImplementation(
        async (preset: string, options: { name: string }) => {
          daemons.push(process.env['NX_DAEMON']);
          return generates()(preset, options);
        }
      );
      jest.replaceProperty(process, 'env', {
        ...process.env,
        NX_DAEMON: value,
      });

      await main(['ngrx', 'orders', '--directory=.']);

      expect(daemons).toEqual(['false']);
      expect(process.env['NX_DAEMON']).toBe(value);
      jest.restoreAllMocks();
    }
  );

  it('given no --directory, when created, then create-nx-workspace runs in the folder itself', async () => {
    await main(['ngrx', 'orders']);

    expect(entries()).toEqual(['orders']);
    expect(createWorkspace).toHaveBeenCalledWith(
      expect.any(String),
      expect.not.objectContaining({ skipGit: expect.anything() })
    );
  });
});

describe('workspace in the current folder is refused', () => {
  it('given other entries, when started, then they are named and nothing is generated', async () => {
    write(folder, { 'notes.txt': 'n', '.env': 'e', 'README.md': 'r' });

    const creation = main(['ngrx', 'orders', '--directory=.']);

    await expect(creation).rejects.toThrow(
      'Remove these entries first: .env, notes.txt.'
    );
    expect(createWorkspace).not.toHaveBeenCalled();
    expect(entries()).toEqual(['.env', 'README.md', 'notes.txt']);
  });

  it.each([
    [['--directory=apps'], 'apps'],
    [['--directory', '..'], '..'],
    [['--directory='], ''],
    [['--directory'], ''],
  ])(
    'given %j, when started, then the value is rejected',
    async (args, value) => {
      const creation = main(['ngrx', 'orders', ...args]);

      await expect(creation).rejects.toThrow(
        `Invalid value "${value}" for --directory. Only "." (the current folder) is supported.`
      );
      expect(createWorkspace).not.toHaveBeenCalled();
    }
  );

  it.each(['..', '.hidden', 'a/b', '--verbose'])(
    'given the name %s, when started, then it is rejected',
    async (name) => {
      const creation = main(['ngrx', name, '--directory=.']);

      await expect(creation).rejects.toThrow(`Invalid name "${name}"`);
      expect(createWorkspace).not.toHaveBeenCalled();
    }
  );
});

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

  it('given a file that cannot be moved, when moving, then the moved files are taken back', async () => {
    write(folder, { '.git/HEAD': 'head' });
    nx.mockImplementation(generates({ ...GENERATED, '.git': 'a file' }));

    const creation = main(['ngrx', 'orders', '--directory=.']);

    await expect(creation).rejects.toThrow();
    expect(entries()).toEqual(['.git', '.gitignore', 'README.md']);
    expect(read('.gitignore')).toBe('mine\n');
    expect(read('README.md')).toBe('mine\n');
    expect(existsSync(join(folder, '.git/HEAD'))).toBe(true);
  });
});
