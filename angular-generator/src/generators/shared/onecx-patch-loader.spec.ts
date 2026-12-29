/** @jest-environment node */
import { readFileSync } from 'fs';
import { join } from 'path';
import { runInNewContext } from 'vm';

/**
 * Contract of the rspack patch loader that the generated `rspack.config.js`
 * appends to `module.rules`:
 *   - modules under `@openng/optimus-ui` / `@openng/optimus-ui-utils` get their
 *     element creation and shared-style-name guards rewritten;
 *   - modules under `@angular/platform-browser` get their `<style>` element
 *     creation rewritten;
 *   - every other module is passed through untouched.
 */
interface PatchLoaderModule {
  (source: string): string;
  getOneCXRspackPatchLoaderRule(): PatchLoaderRule;
}

interface PatchLoaderRule {
  test: RegExp;
  use: { loader: string }[];
}

const LOADER_PATH = join(__dirname, '../angular/files/onecx-patch.loader.js');

/**
 * The loader is CommonJS, so it is executed in a fresh vm context with the
 * `module`/`__filename`/`require` bindings it closes over.
 */
function loadPatchLoader(): PatchLoaderModule {
  const sandbox = { module: { exports: null } };
  const loaderRequire = Object.assign((id: string) => require(id), {
    resolve: (id: string) => require.resolve(id),
  });
  runInNewContext(readFileSync(LOADER_PATH, 'utf8'), {
    module: sandbox.module,
    __filename: LOADER_PATH,
    require: loaderRequire,
  });
  return sandbox.module.exports as PatchLoaderModule;
}

/** The real loader module, loaded once so every scenario below runs against it. */
const loader = loadPatchLoader();

function transform(resourcePath: string | undefined, source: string): string {
  return loader.call({ resourcePath }, source);
}

const styleNameGuardFixture =
  'Theme.setLoadedStyleName(base);Base.setLoadedStyleName(theme);';
const createElementFixture = 'const node = document.createElement("div");';
const sharedStyleFixture =
  "this.doc.createElement('style');this.doc.createElement('link');";
const passthroughFixture = `${createElementFixture}\n${styleNameGuardFixture}\n${sharedStyleFixture}`;

const optimusPaths = [
  '/app/node_modules/@openng/optimus-ui/fesm2022/optimus-ui.mjs',
  '/app/node_modules/@openng/optimus-ui-utils/fesm2022/optimus-ui-utils.mjs',
  'C:\\app\\node_modules\\@openng\\optimus-ui\\fesm2022\\optimus-ui.mjs',
];

const optimusModulePath = optimusPaths[0];
const platformBrowserModulePath =
  '/app/node_modules/@angular/platform-browser/fesm2020/platform-browser.mjs';

/** Every rewrite the optimus modules are expected to receive, in fixture order. */
const rewrittenOptimusFixture = [
  'const node = document.createOnecxElement({"this": this, "arguments": Array.from(arguments)},"div");',
  '(function(_){})(base);(function(_){})(theme);',
  sharedStyleFixture,
].join('\n');

describe('the OneCX rspack patch loader, rewriting optimus modules', () => {
  it.each(optimusPaths)(
    'given the optimus module path %s, when it patches the source, then every rewrite is applied',
    (resourcePath) => {
      expect(transform(resourcePath, passthroughFixture)).toBe(
        rewrittenOptimusFixture
      );
    }
  );
});

describe('OneCX rspack patch loader', () => {
  describe('module transforms', () => {
    it('given an optimus module, when it patches the source, then element creation is routed through the runtime hook', () => {
      const patched = transform(optimusModulePath, createElementFixture);

      expect(patched).toBe(
        'const node = document.createOnecxElement({"this": this, "arguments": Array.from(arguments)},"div");'
      );
    });

    it('given an optimus module, when it rewrites the style-name guards, then both the Theme and Base hooks are disabled', () => {
      const patched = transform(optimusModulePath, styleNameGuardFixture);

      expect(patched).toBe('(function(_){})(base);(function(_){})(theme);');
    });

    it('given a platform-browser module, when it patches the source, then only the style element creation is routed through the hook', () => {
      const patched = transform(platformBrowserModulePath, sharedStyleFixture);

      expect(patched).toBe(
        "this.doc.createElementFromSharedStylesHost({'this': this, 'arguments': Array.from(arguments)},'style');this.doc.createElement('link');"
      );
    });
  });

  describe('module pass-through', () => {
    it.each([
      '/app/node_modules/@onecx/other/index.js',
      '/app/node_modules/@openng/optimus-ui-extra/index.js',
      '/app/src/polyfills.ts',
    ])(
      'given the unpatched module path %s, when it transforms the source, then the source is returned unchanged',
      (resourcePath) => {
        const source = passthroughFixture;

        expect(transform(resourcePath, source)).toBe(source);
      }
    );

    it('given a module without a resource path, when it transforms the source, then the source is returned unchanged', () => {
      const source = passthroughFixture;

      expect(transform(undefined, source)).toBe(source);
    });
  });
});

describe('the published rule', () => {
  it.each([...optimusPaths, platformBrowserModulePath])(
    'given the patched module path %s, when the rule tests it, then the module is selected',
    (resourcePath) => {
      const rule = loader.getOneCXRspackPatchLoaderRule();

      expect(rule.test.test(resourcePath)).toBe(true);
    }
  );

  it.each([
    '/app/node_modules/@onecx/angular-accelerator/index.js',
    '/app/node_modules/@openng/optimus-ui-extra/index.js',
    '/app/node_modules/@angular/core/index.js',
    '/app/src/polyfills.ts',
  ])(
    'given the unpatched module path %s, when the rule tests it, then the module is skipped',
    (resourcePath) => {
      const rule = loader.getOneCXRspackPatchLoaderRule();

      expect(rule.test.test(resourcePath)).toBe(false);
    }
  );

  it('given the published rule, when it is inspected, then it resolves the loader to this very file', () => {
    const rule = loader.getOneCXRspackPatchLoaderRule();

    expect(rule.use).toEqual([{ loader: LOADER_PATH }]);
  });
});
