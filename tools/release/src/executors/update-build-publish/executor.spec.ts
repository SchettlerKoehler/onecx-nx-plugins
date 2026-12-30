import { ExecutorContext } from '@nx/devkit';
import { exec, execSync } from 'child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import updateBuildPublishExecutor from './executor';

jest.mock('child_process', () => ({ exec: jest.fn(), execSync: jest.fn() }));

type ExecCallback = (
  error: Error | null,
  result: { stdout: string; stderr: string }
) => void;

describe('updateBuildPublishExecutor', () => {
  const version = process.env.VERSION;
  let projectRoot: string;
  let context: ExecutorContext;
  let log: jest.SpyInstance;

  function buildAnswers(stdout: string, stderr: string): void {
    jest
      .mocked(exec)
      .mockImplementation(((_command: string, done: ExecCallback) =>
        done(null, { stdout, stderr })) as unknown as typeof exec);
  }

  beforeEach(() => {
    projectRoot = mkdtempSync(join(tmpdir(), 'release-'));
    writeFileSync(join(projectRoot, 'package.json'), '{"version":"1.0.0"}');
    context = {
      projectName: 'lib',
      projectsConfigurations: {
        version: 2,
        projects: { lib: { root: projectRoot } },
      },
    } as unknown as ExecutorContext;
    process.env.VERSION = '2.0.0';
    jest.mocked(execSync).mockReset();
    jest.spyOn(console, 'info').mockImplementation(() => undefined);
    log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    if (version === undefined) delete process.env.VERSION;
    else process.env.VERSION = version;
    rmSync(projectRoot, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  it('given a successful build, when releasing, then the version is set, the library built and published', async () => {
    buildAnswers('built', '');

    const result = await updateBuildPublishExecutor(
      { buildTarget: 'build' },
      context
    );

    expect(result).toEqual({ success: true });
    expect(
      JSON.parse(readFileSync(join(projectRoot, 'package.json'), 'utf-8'))
        .version
    ).toBe('2.0.0');
    expect(exec).toHaveBeenCalledWith(
      'nx build --project lib',
      expect.any(Function)
    );
    expect(execSync).toHaveBeenCalledWith(
      expect.stringContaining('npm publish')
    );
    expect(log.mock.calls).toEqual([['built']]);
  });

  it('given build warnings on stderr, when releasing, then they are logged and publishing continues', async () => {
    buildAnswers('', 'warning');

    await updateBuildPublishExecutor({ buildTarget: 'build' }, context);

    expect(log.mock.calls).toEqual([['stderr', 'warning']]);
    expect(execSync).toHaveBeenCalledTimes(1);
  });
});
