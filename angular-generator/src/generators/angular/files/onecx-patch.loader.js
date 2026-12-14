/**
 * Rspack loader that re-implements the two `ModifySourcePlugin` patches the
 * webpack build applied to third-party sources.
 *
 * It performs plain source-string (global) replacements and is only applied to
 * modules whose resource path matches the source-patch rules:
 *   - `@openng/optimus-ui` / `@openng/optimus-ui-utils` -> element creation + style-load patches
 *   - `@angular/platform-browser` -> Angular `SharedStylesHost` patch
 *
 * The replacement strings contain no `$` so they are safe to use verbatim with
 * `String#replace` (no special replacement-pattern handling required), matching
 * the `ReplaceOperation('all', search, replace)` semantics of the webpack plugin.
 *
 * The generated app ships default implementations of all three hooks
 * (`document.createOnecxElement`, `document.createElementFromPrimeNg` and
 * `document.createElementFromSharedStylesHost`) in `src/polyfills.ts`: each
 * delegates to the native `document.createElement` so the app works standalone,
 * while the OneCX shell host overrides them to attach style-scoping data
 * (see `onecx-shell-ui` `dynamic-content.utils.ts` /
 * `shared-styles-host-overwrites.utils.ts` / `primeng-overwrites.utils.ts`).
 */
function sourcePatchLoader(source) {
  const resourcePath = this.resourcePath || ''

  let result = source

  // Optimus UI patch: route `document.createElement(` through a runtime hook and
  // disable shared style-name guards so each scoped app can load its styles.
  if (/[/\\]node_modules[/\\]@openng[/\\]optimus-ui(-utils)?[/\\]/.test(resourcePath)) {
    result = result.replace(
      /document\.createElement\(/g,
      'document.createOnecxElement({"this": this, "arguments": Array.from(arguments)},'
    )
    result = result.replace(/\b(Theme|Base)\.setLoadedStyleName\b/g, '(function(_){})')
  }

  // Angular `SharedStylesHost` patch: route the `<style>` element creation
  // through a runtime hook.
  if (/[/\\]node_modules[/\\]@angular[/\\]platform-browser[/\\]/.test(resourcePath)) {
    result = result.replace(
      /this\.doc\.createElement\('style'/g,
      "this.doc.createElementFromSharedStylesHost({'this': this, 'arguments': Array.from(arguments)},'style'"
    )
  }

  return result
}

// The module rule the generated rspack.config.js appends to `module.rules`.
// Rspack honors RegExp/string `test` (not a function `test`), so use a RegExp
// scoped to the patched third-party package paths. The loader resolves to this
// file itself.
sourcePatchLoader.getOneCXRspackPatchLoaderRule = function getOneCXRspackPatchLoaderRule() {
  return {
    test: /[/\\]node_modules[/\\](?:@openng[/\\]optimus-ui(?:-utils)?[/\\]|@angular[/\\]platform-browser[/\\])/,
    use: [{ loader: require.resolve(__filename) }],
  };
};

module.exports = sourcePatchLoader;