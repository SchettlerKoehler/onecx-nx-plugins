import { ExecutorContext } from '@nx/devkit';
import { execSync } from 'child_process';
import npmPublish from './executor';

jest.mock('child_process', () => ({ execSync: jest.fn() }));

describe('npmPublish', () => {
  const channel = process.env.CHANNEL;
  const context = {
    projectName: 'lib',
    projectsConfigurations: {
      version: 2,
      projects: { lib: { root: 'libs/lib' } },
    },
  } as unknown as ExecutorContext;

  beforeEach(() => jest.mocked(execSync).mockReset());

  afterEach(() => {
    if (channel === undefined) delete process.env.CHANNEL;
    else process.env.CHANNEL = channel;
  });

  it('given a channel, when publishing, then the build output is published with that tag', async () => {
    process.env.CHANNEL = 'rc';

    const result = await npmPublish({}, context);

    expect(result).toEqual({ success: true });
    expect(execSync).toHaveBeenCalledWith(
      'cd ./dist/libs/lib && npm publish --tag=rc'
    );
  });

  it('given no channel, when publishing, then the latest tag is used', async () => {
    delete process.env.CHANNEL;

    await npmPublish({}, context);

    expect(execSync).toHaveBeenCalledWith(
      'cd ./dist/libs/lib && npm publish --tag=latest'
    );
  });
});
