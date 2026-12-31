# onecx-angular-generator

This library was generated with [Nx](https://nx.dev).

## Building

Run `nx build angular-generator` to build the library.

## Running unit tests

Run `nx test angular-generator` to execute the unit tests via [Jest](https://jestjs.io).

## Page generator behaviour

- `feature` fails when the feature directory already exists.
- `search` fails when the feature already has a search page. A feature holds one search.
- `create-update` and `delete` need the search page of the resource and fail without it.
- `--resource` is converted to its class name (`line-item` becomes `LineItem`).
- A standalone app is detected from `@onecx/angular-standalone-shell` in `package.json`.
- Without a terminal, with `--no-interactive` or with `--non-interactive`, nothing is
  prompted: missing values get their default, and a missing `--pageName` is an error.

## Installed versions of a generated app

- `preset`, `angular` and `ngrx` (without `--skipInitAngular`) add `overrides` to
  `package.json` for packages with known vulnerabilities. npm does not apply new overrides to installed packages.
- `preset` (also used by `create-workspace`) deletes `package-lock.json` and
  `node_modules` before it installs. If that install fails, run `npm install`.
- `angular` and `ngrx`, run directly, delete nothing. To apply the overrides, delete
  `package-lock.json` and `node_modules`, then run `npm install`. This resolves all
  versions again.
- npm 10 can bring overridden versions back when a package is added later. npm 11 does not.
  Deleting `package-lock.json` and `node_modules` and installing again fixes it.
- Adding a direct dependency with a version in an overridden range (`uuid@^9`) fails
  with `EOVERRIDE` on npm 11. npm 10 saves the override version instead.
- `glob` and `webpack-dev-server` are overridden per dependent, in every version, because
  npm 10 rejects the lockfile in `npm ci` when the override key names a version range.
  Other dependents keep the `glob` they ask for.

## Tests of generated apps

New apps run their specs with Vitest and AnalogJS (`vitest.config.mts`). The later
generators (`search`, `details`, `create-update`, `delete`, `ngrx-page`) write Jest
specs when the app has a `jest.config.*` file, else Vitest specs.

## Local Rspack smoke test

Generated Angular 22 workspaces use Nx 24.2.1, which supports Angular 22.2+ without
Angular peer overrides or `legacy-peer-deps`. `src/...` imports are mapped in
TypeScript, Rspack, and Vitest without the deprecated `baseUrl` option.
Build/serve, Vitest, and ESLint targets are inferred from their configuration files.
Generated workspaces use flat ESLint configuration only.

The local NgRx test workspace is at `~/onecx/test-app/lib-management` and was
generated from this checkout's sources. Its build and serve targets use
Rspack CLI targets inferred by `@nx/rspack/plugin`, and its `rspack.config.js` is rendered from the
[Rspack configuration template](src/generators/angular/files/rspack.config.js.template).

Global styles use package imports without `node_modules/` prefixes so Rspack
resolves dependency styles.

Translation extraction uses a separate `build-i18n` target with the Angular
`@angular/build:application` builder; `extract-i18n` must not consume the Rspack build target.

Generated Angular workspaces do not include a custom `.babelrc`; Angular's build
and i18n extraction tools manage their own transforms. For workspaces generated
with the old `latest`, `react`, and `stage-0` presets, remove that legacy `.babelrc`
before running `nx run extract-i18n`.

## Mutation testing of a generated app

The app generator adds Stryker, `npm run test:mutation` and a changed-line gate
(`tools/mutation.cjs`), see
[Mutation Testing](../docs/modules/onecx-nx-plugins/pages/mutation-testing.adoc).
