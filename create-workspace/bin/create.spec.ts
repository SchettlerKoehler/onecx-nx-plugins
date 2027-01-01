/** @jest-environment node */
import { createWorkspace } from 'create-nx-workspace';
import { execFileSync } from 'child_process';
import { main } from './create';

jest.mock('create-nx-workspace', () => ({
  createWorkspace: jest
    .fn()
    .mockResolvedValue({ directory: '/generated/orders' }),
}));
jest.mock('child_process', () => ({ execFileSync: jest.fn() }));

describe('workspace prefix forwarding', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each(['angular', 'ngrx', 'standalone-ngrx', 'react'])(
    'forwards omitted, empty, legacy and custom prefixes to the %s preset',
    async (flavor) => {
      for (const [args, expected] of [
        [[], undefined],
        [['--appPrefix='], ''],
        [['--appPrefix', ''], ''],
        [['--appPrefix', 'onecx'], 'onecx'],
        [['--appPrefix=acme'], 'acme'],
      ] as const) {
        await main([flavor, 'orders', ...args, '--no-interactive']);
        const plugin = flavor === 'react' ? 'react' : 'angular';
        expect(createWorkspace).toHaveBeenLastCalledWith(
          expect.stringContaining(`@onecx/${plugin}-generator@`),
          expect.objectContaining({
            name: 'orders',
            flavor,
            formatter: 'prettier',
            interactive: false,
            'non-interactive': true,
            ...(expected !== undefined ? { appPrefix: expected } : {}),
          })
        );
        if (expected === undefined) {
          expect(jest.mocked(createWorkspace).mock.lastCall?.[1]).not.toHaveProperty(
            'appPrefix'
          );
        }
        expect(execFileSync).toHaveBeenLastCalledWith(
          'npm',
          ['run', 'prepare'],
          { cwd: '/generated/orders', stdio: 'inherit' }
        );
      }
    }
  );

  it.each([
    ['ngrx', 'orders', '--appPrefix'],
    ['ngrx', 'orders', '--appPrefix', '--no-interactive'],
  ])('rejects a missing prefix value: %j', async (...args) => {
    await expect(main(args)).rejects.toThrow(
      'Please provide a value for --appPrefix'
    );
    expect(createWorkspace).not.toHaveBeenCalled();
  });
});

describe('react app option forwarding', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    [['--styles=tailwind'], { styles: 'tailwind' }],
    [['--aiTool', 'copilot'], { aiTool: 'copilot' }],
    [['--stateManagement=zustand'], { stateManagement: 'zustand' }],
  ])(
    'given %s, when the workspace is created, then the preset receives it',
    async (args, expected) => {
      await main(['react', 'orders', ...args]);

      expect(createWorkspace).toHaveBeenLastCalledWith(
        expect.stringContaining('@onecx/react-generator@'),
        expect.objectContaining(expected)
      );
    }
  );
});

describe('ci option forwarding', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each(['none', 'github', 'gitlab'])(
    'given --ci=%s, when the workspace is created, then the preset receives it',
    async (ci) => {
      await main(['ngrx', 'orders', `--ci=${ci}`]);

      expect(createWorkspace).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ ci })
      );
    }
  );

  it.each(['angular', 'react'])(
    'given an unknown --ci for %s, when started, then no workspace is created',
    async (flavor) => {
      const creation = main([flavor, 'orders', '--ci', 'jenkins']);

      await expect(creation).rejects.toThrow(
        'Invalid value "jenkins" for --ci. Use one of: none, github, gitlab.'
      );
      expect(createWorkspace).not.toHaveBeenCalled();
    }
  );
});

describe('required arguments', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    ['nothing', [], 'Please provide a flavor for the workspace.'],
    ['an unknown flavor', ['vue'], 'Unknown flavor "vue".'],
    ['no name', ['angular'], 'Please provide a name for the workspace.'],
  ])(
    'given %s, when started, then no workspace is created',
    async (_name, args, message) => {
      const creation = main(args);

      await expect(creation).rejects.toThrow(message);
      expect(createWorkspace).not.toHaveBeenCalled();
    }
  );
});

describe('options without a value', () => {
  it('given --ci at the end, when started, then its value is asked for', async () => {
    const creation = main(['angular', 'orders', '--ci']);

    await expect(creation).rejects.toThrow('Please provide a value for --ci.');
  });
});

describe('git repository of the workspace', () => {
  beforeEach(() => jest.clearAllMocks());

  const gitInit = [
    'git',
    ['init', '-b', 'main'],
    { cwd: '/generated/orders', stdio: 'inherit' },
  ] as const;

  it.each([
    ['inside another repository', '/generated\n', 1],
    ['its own repository', '/generated/orders\n', 0],
  ])(
    'given a workspace that is %s, when created, then a repository exists for it',
    async (_name, root, inits) => {
      jest.mocked(execFileSync).mockReturnValueOnce(root);

      await main(['angular', 'orders']);

      expect(
        jest
          .mocked(execFileSync)
          .mock.calls.filter((call) => call[1]?.[0] === 'init')
      ).toEqual(Array(inits).fill(gitInit));
    }
  );

  it('given no git repository around it, when created, then none is initialised', async () => {
    jest.mocked(execFileSync).mockImplementationOnce(() => {
      throw new Error('not a git repository');
    });

    await main(['angular', 'orders']);

    expect(execFileSync).not.toHaveBeenCalledWith(...gitInit);
  });
});
