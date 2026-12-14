import { readFileSync } from 'fs';
import { join } from 'path';
import { runInNewContext } from 'vm';

interface ConfigTestModule {
  configModule: {
    exports: (env: { production: boolean }) => Promise<unknown>;
  };
  dependencies: Record<string, unknown>;
  createConfig: jest.Mock;
  merge: jest.Mock;
  Plugin: typeof MockPlugin;
  rule: { test: RegExp };
}

export async function loadRspackConfig(): Promise<{
  configModule: {
    exports: (env: { production: boolean }) => Promise<unknown>;
  };
  createConfig: jest.Mock;
  merge: jest.Mock;
  Plugin: typeof MockPlugin;
  rule: { test: RegExp };
}> {
  const source = readFileSync(
    join(__dirname, '../files/rspack.config.js.template'),
    'utf8'
  ).replaceAll('<%= applicationName %>', 'example-ui');
  const { configModule, dependencies, createConfig, merge, Plugin, rule } =
    createConfigModule();
  runInNewContext(source, {
    module: configModule,
    __dirname: '/app',
    process: { env: {} },
    structuredClone,
    require: (name: string) => resolveDependency(name, dependencies),
  });
  return { configModule, createConfig, merge, Plugin, rule };
}

class MockPlugin {
  constructor(public options?: unknown) {}
}

function createConfigModule(): ConfigTestModule {
  const rule = { test: /patched/ };
  const createConfig = jest.fn().mockResolvedValue([{ module: { rules: [] } }]);
  const merge = jest.fn((base, custom) => ({
    ...base,
    ...custom,
    module: { ...base.module, ...custom.module },
  }));
  const dependencies = createDependencies(createConfig, merge, rule);
  const configModule = {
    exports: async () => ({}),
  };
  return {
    configModule,
    dependencies,
    createConfig,
    merge,
    Plugin: MockPlugin,
    rule,
  };
}

function createDependencies(
  createConfig: jest.Mock,
  merge: jest.Mock,
  rule: { test: RegExp }
): Record<string, unknown> {
  return {
    '@nx/angular-rspack': { createConfig },
    '@module-federation/enhanced/rspack': {
      ModuleFederationPlugin: MockPlugin,
    },
    '@rspack/core': { DefinePlugin: MockPlugin },
    '@onecx/build-utils/plugins/merge-global-css': MockPlugin,
    'webpack-merge': { merge },
    './module-federation.config': { name: 'example' },
    './onecx-patch.loader.js': { getOneCXRspackPatchLoaderRule: () => rule },
    './proxy.conf.js': [],
    path: { resolve: (...parts: string[]) => parts.join('/') },
  };
}

function resolveDependency(
  name: string,
  dependencies: Record<string, unknown>
): unknown {
  if (!(name in dependencies)) {
    throw new Error(`Unexpected dependency: ${name}`);
  }
  return dependencies[name];
}
