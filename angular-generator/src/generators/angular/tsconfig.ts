import { Tree, updateJson } from '@nx/devkit';
import { applicationNames } from '@onecx/generator-utils';
import { AngularGeneratorSchema } from './schema';

function adaptSpecTsConfig(tree: Tree): void {
  updateJson(tree, 'tsconfig.spec.json', (json) => {
    json.compilerOptions.moduleResolution = 'bundler';
    // Class fields as in the app build. The target stays below es2017, so that
    // zone.js (fakeAsync, waitForAsync, whenStable) can follow async/await.
    json.compilerOptions.useDefineForClassFields = false;
    return json;
  });
}

function adaptAppTsConfig(tree: Tree, options: AngularGeneratorSchema): void {
  const { remoteModuleFileName } = applicationNames(options);
  updateJson(tree, 'tsconfig.app.json', (json) => {
    json.files = Array.from(
      new Set([
        ...(json.files ?? []),
        'src/main.ts',
        `src/app/${remoteModuleFileName}.remote.module.ts`,
        'src/polyfills.ts',
      ])
    );
    json.compilerOptions = {
      ...json.compilerOptions,
      useDefineForClassFields: false,
    };
    return json;
  });
}

// The application template pins typescript@~6.0.x, where `baseUrl` is deprecated and
// hard-fails with TS5101. `baseUrl` is only used to make `src/`-rooted imports
// resolvable, so drop it and express the same resolution through `paths` (whose
// targets become workspace-relative once `baseUrl` is gone) plus matching Rspack
// resolve aliases in rspack.config.js.template. TS path mappings only guide
// TypeScript; the bundler resolves the actual imports, hence both sides.
function adaptBaseTsConfig(tree: Tree): void {
  updateJson(tree, 'tsconfig.json', (json) => {
    const { compilerOptions } = json;
    compilerOptions.moduleResolution = 'bundler';
    // OneCX exposes ambient const enums that must be inlined in builds and tests.
    compilerOptions.isolatedModules = false;
    delete compilerOptions.baseUrl;
    compilerOptions.paths = {
      ...compilerOptions.paths,
      src: ['./src'],
      'src/*': ['./src/*'],
    };
    return json;
  });
}

export function adaptTsConfig(
  tree: Tree,
  options: AngularGeneratorSchema
): void {
  adaptSpecTsConfig(tree);
  adaptAppTsConfig(tree, options);
  adaptBaseTsConfig(tree);
}
