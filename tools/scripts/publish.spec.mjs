import { jest } from '@jest/globals';

const readFileSync = jest.fn();
const writeFileSync = jest.fn();
const execSync = jest.fn();
const readCachedProjectGraph = jest.fn();
const getOutputsForTargetAndConfiguration = jest.fn();

jest.unstable_mockModule('fs', () => ({ readFileSync, writeFileSync }));
jest.unstable_mockModule('child_process', () => ({ execSync }));
jest.unstable_mockModule('@nx/devkit', () => ({
  default: { readCachedProjectGraph, getOutputsForTargetAndConfiguration },
}));

const publishable = (root) => ({ data: { root, targets: { publish: {} } } });

const argv = process.argv;
let manifests;

async function publish(...args) {
  process.argv = ['node', 'publish.mjs', ...args];
  await import('./publish.mjs');
}

function workspaceManifests() {
  return {
    'libs/lib/package.json': '{"name":"@onecx/lib"}',
    'libs/utils/package.json': '{"name":"@onecx/utils"}',
    'libs/unnamed/package.json': '{}',
    'package.json': JSON.stringify({
      name: '@onecx/lib',
      version: '0.0.0',
      dependencies: { '@onecx/utils': '0.0.0', tslib: '^2' },
    }),
  };
}

function projectGraph() {
  return {
    nodes: {
      lib: publishable('libs/lib'),
      utils: publishable('libs/utils'),
      unnamed: publishable('libs/unnamed'),
      broken: publishable('libs/broken'),
      internal: { data: { root: 'libs/internal' } },
      external: {},
    },
  };
}

function readManifest(file) {
  if (file in manifests) return manifests[file];
  throw new Error('missing');
}

function exitWithError(code) {
  throw new Error(`exit ${code}`);
}

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  manifests = workspaceManifests();
  readFileSync.mockImplementation(readManifest);
  readCachedProjectGraph.mockReturnValue(projectGraph());
  getOutputsForTargetAndConfiguration.mockReturnValue(['dist/lib']);
  jest.spyOn(process, 'chdir').mockImplementation(() => undefined);
  jest.spyOn(process, 'exit').mockImplementation(exitWithError);
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  process.argv = argv;
  jest.restoreAllMocks();
});

describe('given a publishable project', () => {
  it('when published with a tag, then internal packages are pinned to the version', async () => {
    await publish('lib', '1.2.3', 'latest');

    expect(process.chdir).toHaveBeenCalledWith('dist/lib');
    expect(JSON.parse(writeFileSync.mock.calls[0][1])).toEqual({
      name: '@onecx/lib',
      version: '1.2.3',
      dependencies: { '@onecx/utils': '1.2.3', tslib: '^2' },
    });
    expect(execSync).toHaveBeenCalledWith(
      'npm publish --access public --tag latest'
    );
  });

  it('when published without a tag, then it is published as next', async () => {
    await publish('lib', '1.2.3-rc.1');

    expect(execSync).toHaveBeenCalledWith(
      'npm publish --access public --tag next'
    );
  });
});

describe('given a build output without package.json', () => {
  it('when published, then that is reported', async () => {
    delete manifests['package.json'];

    await publish('lib', '1.2.3');

    expect(console.error).toHaveBeenCalledWith(
      'Error reading package.json file from library build output.'
    );
  });
});

describe('given arguments that cannot be published', () => {
  it.each([
    { name: 'no version', args: ['lib'], message: 'No version provided' },
    { name: 'an invalid version', args: ['lib', 'one'], message: 'got one' },
    { name: 'an unknown project', args: ['no', '1.2.3'], message: 'not find' },
  ])(
    'when given $name, then nothing is published',
    async ({ args, message }) => {
      const publishing = publish(...args);

      await expect(publishing).rejects.toThrow('exit 1');
      expect(console.error).toHaveBeenCalledWith(
        expect.stringContaining(message)
      );
      expect(execSync).not.toHaveBeenCalled();
    }
  );

  it('when there are two build outputs, then nothing is published', async () => {
    getOutputsForTargetAndConfiguration.mockReturnValue(['a', 'b']);

    const publishing = publish('lib', '1.2.3');

    await expect(publishing).rejects.toThrow('exit 1');
    expect(execSync).not.toHaveBeenCalled();
  });
});
