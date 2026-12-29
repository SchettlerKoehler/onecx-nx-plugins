/** @jest-environment node */
import { readJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import presetGenerator from '../preset/generator';

const argv = process.argv;
beforeAll(() => {
  process.argv = [...argv, '--non-interactive'];
});
afterAll(() => {
  process.argv = argv;
});

async function createApp() {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await presetGenerator(tree, { name: 'orders', flavor: 'react' });
  return tree;
}

describe('react app targets', () => {
  // Nx 24 has no build, serve or test executor; the plugins read the configs
  it('given a generated app, when its targets are resolved, then they come from one Vite and one ESLint config', async () => {
    const tree = await createApp();

    const plugins = readJson(tree, 'nx.json').plugins.map(
      (entry: { plugin: string }) => entry.plugin
    );

    expect(plugins).toEqual(
      expect.arrayContaining([
        '@nx/eslint/plugin',
        '@nx/vite/plugin',
        '@nx/vitest',
      ])
    );
    expect(
      tree
        .children('.')
        .filter((file) => /^(vite|eslint)\.config\./.test(file))
        .sort()
    ).toEqual(['eslint.config.js', 'vite.config.ts']);
  }, 60000);

  // a script such as `"build": "nx build"` would otherwise call itself
  it('given a generated app, when Nx resolves its targets, then no npm script replaces an inferred one', async () => {
    const tree = await createApp();

    const { nx } = readJson(tree, 'package.json');

    expect(nx.includedScripts).toEqual([]);
  }, 60000);

  // `vite build` does not check types
  it('given a generated app, when it is built, then its types are checked first', async () => {
    const tree = await createApp();

    const { targets } = readJson(tree, 'project.json');

    expect(targets.typecheck.options.command).toBe(
      'tsc --noEmit -p tsconfig.app.json'
    );
    expect(targets.build.dependsOn).toEqual(['^build', 'typecheck']);
  }, 60000);

  it('given a generated app, when its dev server is started, then only the serve target turns on hot reload', async () => {
    const tree = await createApp();

    const { targets } = readJson(tree, 'project.json');
    const vite = tree.read('vite.config.ts', 'utf8');

    expect(targets.serve.options.env).toEqual({ ONECX_HMR: 'true' });
    expect(vite).toContain("hmr: process.env.ONECX_HMR === 'true'");
  }, 60000);

  it('given a generated app, when its environment is read, then a production build reports production', async () => {
    const tree = await createApp();

    const environment = tree.read('src/environments/environment.ts', 'utf8');

    expect(environment).toContain('production: import.meta.env.PROD');
  }, 60000);

  it('given a generated app, when its dev server is configured, then it is reachable on port 4200 from outside the container', async () => {
    const tree = await createApp();

    const vite = tree.read('vite.config.ts', 'utf8');

    expect(vite).toContain("host: '0.0.0.0'");
    expect(vite).toContain('port: 4200');
    expect(vite).toContain("Allow: 'GET, POST, PUT, DELETE, PATCH, OPTIONS'");
  }, 60000);
});
