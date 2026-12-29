import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

jest.mock('create-nx-workspace', () => ({ createWorkspace: jest.fn() }));

describe('given a workspace that cannot be created', () => {
  const argv = process.argv;
  let directory: string;
  let error: jest.SpyInstance;
  let exited: Promise<unknown>;

  /** Runs the command line entry point and waits until it gives up. */
  async function runCli(failure: string): Promise<unknown> {
    process.argv = ['node', 'create-workspace', 'angular', 'orders'];
    jest.isolateModules(() => {
      const { createWorkspace } = require('create-nx-workspace');
      createWorkspace.mockRejectedValue(new Error(failure));
      require('./index');
    });
    return exited;
  }

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'create-workspace-'));
    error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    exited = new Promise((done) =>
      jest
        .spyOn(process, 'exit')
        .mockImplementation((code) => done(code) as never)
    );
  });

  afterEach(() => {
    process.argv = argv;
    rmSync(directory, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  it('when it fails, then the reason is printed and the process exits with an error', async () => {
    const code = await runCli('registry unreachable');

    expect(code).toBe(1);
    expect(error.mock.calls).toEqual([['registry unreachable']]);
  });

  it('when the failure names a log file, then its content is printed too', async () => {
    const log = join(directory, 'error.log');
    writeFileSync(log, 'npm ERR! details');

    await runCli(`install failed\nLog file: ${log}`);

    expect(error).toHaveBeenCalledWith('npm ERR! details');
  });

  it('when the named log file is missing, then only the reason is printed', async () => {
    await runCli(`install failed\nLog file: ${join(directory, 'none.log')}`);

    expect(error).toHaveBeenCalledTimes(1);
  });
});
