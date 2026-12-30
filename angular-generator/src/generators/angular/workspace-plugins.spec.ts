/** @jest-environment node */
import { readJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import angularGenerator from './generator';

// Nx without inference plugins: its application generator leaves none behind.
jest.mock('@nx/angular/generators', () => {
  const actual = jest.requireActual('@nx/angular/generators');
  const { updateJson } = jest.requireActual('@nx/devkit');
  return {
    ...actual,
    applicationGenerator: async (tree: unknown, options: unknown) => {
      const callback = await actual.applicationGenerator(tree, options);
      updateJson(tree, 'nx.json', (json: object) => ({
        ...json,
        plugins: undefined,
      }));
      return callback;
    },
  };
});

describe('Nx plugins of the generated app', () => {
  it('given no plugins registered by Nx, when generated, then the Rspack plugin is registered', async () => {
    const tree = createTreeWithEmptyWorkspace();

    await angularGenerator(tree, { name: 'example' });

    expect(readJson(tree, 'nx.json').plugins).toContainEqual(
      expect.objectContaining({ plugin: '@nx/rspack/plugin' })
    );
  }, 300000);
});
