/** @jest-environment node */
import { createWorkspace } from 'create-nx-workspace';
import { mkdirSync, rmSync } from 'fs';
import { join } from 'path';
import {
  entries,
  folder,
  GENERATED,
  generates,
  nx,
  read,
  useEmptyFolder,
  write,
} from './current-folder.test-utils';
import { main } from './create';

jest.mock('create-nx-workspace', () => ({ createWorkspace: jest.fn() }));
jest.mock('child_process', () => ({ execFileSync: jest.fn() }));

beforeEach(() => jest.resetAllMocks());
useEmptyFolder();

const spec = (app: string) =>
  `version: 1\napp: ${app}\nfeatures: [{name: order, pages: [{type: search}]}]\n`;

const forwarded = () => jest.mocked(createWorkspace).mock.lastCall as never;

describe('create-workspace --spec', () => {
  it.each([
    ['ngrx', '@onecx/angular-generator'],
    ['react', '@onecx/react-generator'],
  ])(
    'given a spec with the flavor %s, then the preset of it gets the file',
    async (flavor, plugin) => {
      write(folder, { 'onecx.yaml': spec(`{flavor: ${flavor}}`) });

      await main(['orders', '--spec=onecx.yaml', '--nxCloud', 'skip']);

      const [preset, options] = forwarded() as [string, Record<string, string>];
      expect(preset).toContain(`${plugin}@`);
      expect(options).toMatchObject({ name: 'orders', flavor });
      expect(Buffer.from(options['specContent'], 'base64url').toString()).toBe(
        spec(`{flavor: ${flavor}}`)
      );
      expect(entries()).toEqual(['onecx.yaml', 'orders']);
    }
  );

  it.each([
    ['the key', spec('{flavor: ngrx, directory: .}'), []],
    ['the flag', spec('{flavor: ngrx}'), ['--directory=.']],
  ])(
    'given %s for the current folder, then the spec file is allowed there and kept',
    async (_how, content, flags) => {
      write(folder, { 'onecx.yaml': content });
      // the workspace has a file of the same name, which must not win
      nx.mockImplementation(
        generates({ ...GENERATED, 'onecx.yaml': 'generated' })
      );

      await main(['orders', '--spec', 'onecx.yaml', ...flags]);

      expect(read('onecx.yaml')).toBe(content);
      expect(entries()).toContain('package.json');
      expect(entries()).not.toContain('orders');
    }
  );

  it('given a spec outside the current folder, then it is read from there', async () => {
    write(folder, { 'specs/onecx.yaml': spec('{flavor: ngrx}') });
    const target = join(folder, 'target');
    mkdirSync(target);
    process.chdir(target);

    await main(['orders', '--spec=../specs/onecx.yaml', '--directory=.']);

    expect(read('target/package.json')).toContain('orders');
    rmSync(target, { recursive: true });
  });

  it.each([
    [
      'a mistake in the file',
      ['orders', '--spec=onecx.yaml'],
      'unknown key "nope"',
    ],
    [
      'a flavor beside the spec',
      ['ngrx', 'orders', '--spec=onecx.yaml'],
      'the flavor comes from app.flavor',
    ],
    [
      'an app option beside the spec',
      ['orders', '--spec=onecx.yaml', '--ci=github'],
      '--ci belongs into the app section',
    ],
    ['no name', ['--spec=onecx.yaml'], 'Please provide a name'],
    [
      'nothing after --spec',
      ['orders', '--spec'],
      'Please provide a file for --spec',
    ],
    [
      'another option after --spec',
      ['orders', '--spec', '--verbose'],
      'Please provide a file for --spec',
    ],
    [
      'an empty --spec',
      ['orders', '--spec='],
      'Please provide a file for --spec',
    ],
    [
      'a missing file',
      ['orders', '--spec=other.yaml'],
      'Cannot read the spec file',
    ],
  ])('given %s, then nothing is created', async (_name, args, message) => {
    write(folder, { 'onecx.yaml': spec('{flavor: ngrx, nope: 1}') });

    await expect(main(args)).rejects.toThrow(message);

    expect(createWorkspace).not.toHaveBeenCalled();
    expect(entries()).toEqual(['onecx.yaml']);
  });

  it('given directory in the file and a name that is a path, then it is refused', async () => {
    write(folder, { 'onecx.yaml': spec('{flavor: ngrx, directory: .}') });

    await expect(main(['../orders', '--spec=onecx.yaml'])).rejects.toThrow(
      'Invalid name'
    );
  });
});
