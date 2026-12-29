/** @jest-environment node */
import { readJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import reactGenerator from './generator';

describe('React Vite toolchain', () => {
  const argv = process.argv;
  beforeAll(() => {
    process.argv = [...argv, '--non-interactive'];
  });
  afterAll(() => {
    process.argv = argv;
  });

  it('generates a single Vite config on Vite 7', async () => {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    await reactGenerator(tree, { name: 'example', aiTool: 'none' });

    expect(tree.exists('vite.config.ts')).toBe(true);
    expect(tree.exists('vite.config.mts')).toBe(false);
    expect(readJson(tree, 'package.json').devDependencies).toMatchObject({
      vite: '^7.1.7',
      '@vitejs/plugin-react': '^5.1.1',
    });
  }, 60000);
});
