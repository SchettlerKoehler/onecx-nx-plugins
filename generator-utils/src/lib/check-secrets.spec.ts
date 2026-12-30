import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const script = './files/check-secrets.cjs';

describe('given staged files and a blacklist', () => {
  const startDirectory = process.cwd();
  const blacklistVariable = process.env['BLACKLIST_FILE'];
  let directory: string;

  /** The script runs on load, so each scenario loads it afresh. */
  function runCheck(): void {
    jest.isolateModules(() => require(script));
  }

  function stage(file: string, content: string): void {
    writeFileSync(join(directory, file), content);
    execFileSync('git', ['add', file]);
  }

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'secrets-'));
    execFileSync('git', ['init', '-q', directory]);
    process.chdir(directory);
    writeFileSync(join(directory, 'blacklist.txt'), 'hunter2\n\n');
    process.env['BLACKLIST_FILE'] = join(directory, 'blacklist.txt');
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.chdir(startDirectory);
    if (blacklistVariable === undefined) delete process.env['BLACKLIST_FILE'];
    else process.env['BLACKLIST_FILE'] = blacklistVariable;
    jest.dontMock('node:os');
    process.exitCode = 0;
    rmSync(directory, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  it('when a staged file holds a forbidden word, then the check fails and names it', () => {
    stage('config.txt', 'password=hunter2');

    runCheck();

    expect(process.exitCode).toBe(1);
    expect(console.error).toHaveBeenCalledWith(
      'Forbidden content found in staged file: config.txt'
    );
  });

  it('when no staged file holds a forbidden word, then the check passes', () => {
    stage('config.txt', 'password=');

    runCheck();

    expect(process.exitCode).toBe(0);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('when no blacklist is configured, then the one in the home directory is read', () => {
    delete process.env['BLACKLIST_FILE'];
    jest.doMock('node:os', () => ({ homedir: () => directory }));
    stage('config.txt', 'hunter2');

    runCheck();

    expect(process.exitCode).toBe(1);
  });
});
