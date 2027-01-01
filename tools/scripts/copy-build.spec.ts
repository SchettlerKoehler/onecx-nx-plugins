import { join, resolve } from 'path';

const root = resolve(__dirname, '../..');
const list = join(root, '.copy-build-to');

jest.mock('child_process', () => ({ execSync: jest.fn() }));
jest.mock('fs', () => ({
  existsSync: jest.fn(),
  readFileSync: jest.fn(),
  writeFileSync: jest.fn(),
}));

describe('copy-build', () => {
  let exit: jest.SpyInstance;

  /** Runs the script, which works on load, against this destination list. */
  function run(content: string | undefined) {
    const files = require('fs');
    const { execSync } = require('child_process');
    files.existsSync.mockReturnValue(content !== undefined);
    files.readFileSync.mockReturnValue(content ?? '');
    require('../../copy-build');
    return { write: files.writeFileSync, copy: execSync };
  }

  beforeEach(() => {
    jest.resetModules();
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    exit = jest
      .spyOn(process, 'exit')
      .mockImplementation(() => undefined as never);
  });
  afterEach(() => jest.restoreAllMocks());

  it('given destinations, when run, then the build output is copied to each of them', () => {
    const { copy } = run('# mine\n/one\n\n  /two  \n');

    expect(copy.mock.calls.map(([command]: string[]) => command)).toEqual([
      `cp -r ${root}/dist/angular-generator /one`,
      `cp -r ${root}/dist/angular-generator /two`,
    ]);
  });

  it('given no destination list, when run, then one with only comments is written', () => {
    const { write } = run(undefined);

    const [file, content] = write.mock.calls[0];
    expect(file).toBe(list);
    expect(
      content.split('\n').filter((line: string) => !/^(#|$)/.test(line))
    ).toEqual([]);
    expect(exit).toHaveBeenCalledWith(0);
  });
});
