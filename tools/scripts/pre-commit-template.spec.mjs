import { jest } from '@jest/globals';
import { createHash } from 'node:crypto';

const existsSync = jest.fn();
const readFileSync = jest.fn();
const writeFileSync = jest.fn();
const mkdirSync = jest.fn();

jest.unstable_mockModule('node:fs', () => ({
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
}));

const hook = Buffer.from('#!/bin/sh\n');
const sha256 = createHash('sha256').update(hook).digest('hex');
const commit = 'a'.repeat(40);

function provide(metadata) {
  const provenance = Buffer.from(JSON.stringify(metadata));
  existsSync.mockReturnValue(true);
  readFileSync.mockImplementation((url) =>
    url.href.endsWith('provenance.json') ? provenance : hook
  );
  return createHash('sha256').update(hook).update(provenance).digest('hex');
}

const argv = process.argv;
let log;

async function run(...args) {
  process.argv = ['node', 'pre-commit-template.mjs', ...args];
  await import('./pre-commit-template.mjs');
}

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  process.argv = argv;
  jest.restoreAllMocks();
});

describe('given unknown arguments', () => {
  it.each([
    ['an unknown command', ['move', 'angular-generator'], 'hash or copy'],
    ['an unknown project', ['hash', 'other'], 'angular-generator or'],
  ])('when given %s, then it fails', async (_name, args, message) => {
    await expect(run(...args)).rejects.toThrow(message);
  });
});

describe('given a prepared template', () => {
  it('when hashed, then the hash covers hook and provenance', async () => {
    const expected = provide({ sha256, commit });

    await run('hash', 'angular-generator');

    expect(log).toHaveBeenCalledWith(expected);
  });

  it('when copied, then it lands in the build output', async () => {
    provide({ sha256, commit });

    await run('copy', 'angular-generator');

    expect(writeFileSync.mock.calls.map(([url]) => url.pathname)).toEqual([
      expect.stringContaining('dist/angular-generator'),
      expect.stringContaining('provenance.json'),
    ]);
  });
});

describe('given a template that does not match its provenance', () => {
  it.each([
    {
      name: 'a damaged hook',
      command: 'hash',
      metadata: { sha256: 'wrong', commit },
      message: 'checksum',
    },
    {
      name: 'an unversioned hook',
      command: 'copy',
      metadata: { sha256 },
      message: 'provenance',
    },
  ])(
    'when it is $name, then it is rejected',
    async ({ command, metadata, message }) => {
      provide(metadata);

      await expect(run(command, 'angular-generator')).rejects.toThrow(message);
      expect(writeFileSync).not.toHaveBeenCalled();
    }
  );
});

describe('given no template', () => {
  beforeEach(() => existsSync.mockReturnValue(false));

  it('when hashed, then a fixed hash stands in for it', async () => {
    await run('hash', 'react-generator');

    expect(log).toHaveBeenCalledWith(
      createHash('sha256').update('missing-upstream-hook').digest('hex')
    );
  });

  it('when copied, then nothing is packaged', async () => {
    await run('copy', 'react-generator');

    expect(log).toHaveBeenCalledWith(expect.stringContaining('Skipping'));
    expect(writeFileSync).not.toHaveBeenCalled();
  });
});
