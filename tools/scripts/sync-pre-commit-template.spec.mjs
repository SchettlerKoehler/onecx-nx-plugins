import { jest } from '@jest/globals';

const mkdir = jest.fn();
const writeFile = jest.fn();
const spawnSync = jest.fn();

jest.unstable_mockModule('node:fs/promises', () => ({ mkdir, writeFile }));
jest.unstable_mockModule('node:child_process', () => ({ spawnSync }));

const sha = 'b'.repeat(40);
const file = {
  encoding: 'base64',
  content: Buffer.from('#!/bin/sh\n').toString('base64'),
};

function upstream(commit, template) {
  jest
    .spyOn(global, 'fetch')
    .mockResolvedValueOnce({ ok: true, json: async () => commit })
    .mockResolvedValueOnce({ ok: true, json: async () => template });
}

const argv = process.argv;
const token = process.env.GH_TOKEN;

async function sync(...args) {
  process.argv = ['node', 'sync-pre-commit-template.mjs', ...args];
  await import('./sync-pre-commit-template.mjs');
}

const writtenDirectories = () =>
  mkdir.mock.calls.map(([directory]) => directory.split('/').at(-6));

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  delete process.env.GH_TOKEN;
  spawnSync.mockReturnValue({ status: 0 });
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  process.argv = argv;
  if (token === undefined) delete process.env.GH_TOKEN;
  else process.env.GH_TOKEN = token;
  jest.restoreAllMocks();
});

describe('given the upstream hook', () => {
  beforeEach(() => upstream({ sha }, file));

  it('when synced without arguments, then both generators get the hook of main', async () => {
    await sync();

    expect(global.fetch.mock.calls[0][0]).toContain('/commits/main');
    expect(global.fetch.mock.calls[1][0]).toContain(`?ref=${sha}`);
    expect(writtenDirectories()).toEqual([
      'angular-generator',
      'react-generator',
    ]);
    expect(writeFile).toHaveBeenCalledTimes(4);
  });

  it('when synced for one project with a token, then only that one is written with authorisation', async () => {
    process.env.GH_TOKEN = 'secret';

    await sync('v1', 'react-generator');

    expect(global.fetch.mock.calls[0][0]).toContain('/commits/v1');
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe(
      'Bearer secret'
    );
    expect(writtenDirectories()).toEqual(['react-generator']);
  });
});

describe('given a request that cannot be served', () => {
  it('when the project is unknown, then nothing is downloaded', async () => {
    jest.spyOn(global, 'fetch');

    await expect(sync('main', 'other')).rejects.toThrow('Expected');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('when a download fails, then the status is reported', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({ ok: false, status: 404 });

    await expect(sync()).rejects.toThrow('404');
  });
});

const notShell = {
  encoding: 'base64',
  content: Buffer.from('x').toString('base64'),
};

describe('given an unusable upstream answer', () => {
  it.each([
    { name: 'no commit', commit: {}, template: file, message: 'commit SHA' },
    {
      name: 'no template',
      commit: { sha },
      template: {},
      message: 'did not return the pre-commit template',
    },
    {
      name: 'no shell script',
      commit: { sha },
      template: notShell,
      message: 'Invalid upstream shell hook',
    },
  ])(
    'when it holds $name, then nothing is written',
    async ({ commit, template, message }) => {
      upstream(commit, template);

      await expect(sync()).rejects.toThrow(message);
      expect(writeFile).not.toHaveBeenCalled();
    }
  );
});
