/** @jest-environment node */
import { createWorkspace } from 'create-nx-workspace';
import { createWorkspace as createReactWorkspace } from 'create-nx-workspace-react';
import { execFileSync } from 'child_process';
import { main } from './index';

jest.mock('create-nx-workspace', () => ({
  createWorkspace: jest
    .fn()
    .mockResolvedValue({ directory: '/generated/orders' }),
}));
jest.mock('create-nx-workspace-react', () => ({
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
        const create =
          flavor === 'react' ? createReactWorkspace : createWorkspace;
        const otherCreate =
          flavor === 'react' ? createWorkspace : createReactWorkspace;
        expect(create).toHaveBeenLastCalledWith(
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
        expect(otherCreate).not.toHaveBeenCalled();
        if (expected === undefined) {
          expect(jest.mocked(create).mock.lastCall?.[1]).not.toHaveProperty(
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
    expect(createReactWorkspace).not.toHaveBeenCalled();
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

      expect(createReactWorkspace).toHaveBeenLastCalledWith(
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
      expect(createReactWorkspace).not.toHaveBeenCalled();
    }
  );
});
