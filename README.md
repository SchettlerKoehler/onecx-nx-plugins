# OneCX Nx Plugins

This is the repository for OneCX UI App Generators. It is build with [Nx](https://www.npmjs.com/package/nx).

Learn more about [Nx generators](https://nx.dev/plugin-features/use-code-generators).

## Releases

The `v9` branch publishes stable version 9 releases to the npm `latest` tag.
The `main` branch continues to publish prereleases to the `rc` tag.
Branches `v5` through `v8` retain their existing maintenance channels.

Run the `create-release` GitHub Actions workflow (`release.yml`) on `v9` for
a stable release, or on `main` for a prerelease. Verify that all four packages
are available on npm at the resulting version before considering a release
complete.

## Steps to reproduce how this generator was created

```
npx create-nx-workspace
npm install @nx/plugin@latest
nx g @nx/plugin:plugin angular-generator
nx generate @nx/plugin:generator angular --project angular-generator
nx g create-package create-workspace --project angular-generator --e2eProject ''
npx nx local-registry
npx nx run-many --targets publish --ver 1.0.0 --tag latest --skip-nx-cache
```

## Application naming

New applications have no application prefix by default. To retain the legacy
`onecx-<product>-ui` identity, supply `--appPrefix=onecx`:

```sh
npx @onecx/create-workspace ngrx orders --appPrefix=onecx
npx @onecx/create-workspace react orders --appPrefix=acme
npx @onecx/create-workspace angular orders --appPrefix=""
```

See the [workspace CLI guide](create-workspace/README.md#creating-a-workspace)
for exact syntax, direct-generator usage and derived deployment identifiers.

## Continuous integration for new applications

The app generators of all flavors and `create-workspace` accept
`--ci=none|github|gitlab` (default `none`, which adds nothing):

```sh
npx @onecx/create-workspace ngrx orders --ci=github
npx @onecx/create-workspace react orders --ci=gitlab
```

New applications also get mutation testing with Stryker (`npm run test:mutation`),
and with `--ci` the jobs that run it, see the
[mutation testing guide](docs/modules/onecx-nx-plugins/pages/mutation-testing.adoc).

The shared implementation is in `generator-utils/src/lib/ci`. See the
[CI guide](docs/modules/onecx-nx-plugins/pages/continuous-integration.adoc).

## Local Development

Working on this repository requires Node 24 and npm 11 or newer (`npm ci` fails with npm 10).

The Angular workspace creator, Angular generator, and repository
Angular tooling use Nx 24.2.1. Keep their Nx versions aligned: fresh workspace creation
installs the published generator before applying its application dependencies.
Upgrading only the generated application's Nx packages leaves an incompatible
bootstrap dependency tree.
The React generator, the generated React applications and the workspace creator use
the same Nx version. Generated React apps infer their `build`, `serve`, `test` and
`lint` targets from `vite.config.ts` and `eslint.config.js`. Shared generator
utilities consume the caller's devkit through a peer dependency.

Angular and React generator repository tests and lint use Nx inference plugins.
Test targets enable Node's VM modules for Nx's dynamic imports; run them through
`nx test`.
Nx 24 no longer exports `@nx/jest:jest` or `@nx/eslint:lint`. The plugins in
`nx.json` infer their CLI targets from test and flat ESLint configurations
(Vitest in generated apps, Jest in this repository),
so a missing executor entry in `project.json` does not remove the target.
Use `nx show project <project> --json` to inspect its effective targets.
Flat `eslint.config.mjs` files replace the migrated `.eslintrc.json` files;
the root legacy configuration remains for the release tooling.
Generated Angular apps retain ESLint 9 and its matching `@eslint/js` version,
even when the bootstrap installs ESLint 10, to support their lint plugins.
Angular app and test compilation use bundler resolution without isolated modules
so OneCX's ambient const enums are inlined. Angular Stylelint accepts the
`::ng-deep` selectors emitted by the search-page generator.

E2E suites create isolated workspaces under
`${WORKING_DIR:-<system temp directory>}/nx-plugin-out/run-*/test-project`.
Each run gets a unique directory to avoid collisions between suites or concurrent
runs. Workspaces are retained for inspection; the generated path is logged.

Before building the Angular or React generator, snapshot the current shared
pre-commit template:

```sh
npm run prepare:templates
npm run build
```

The template is downloaded from `onecx/onecx-ai-workflows` at its current `main`
commit. To reproduce a previous snapshot, pass its commit SHA:
`npm run prepare:templates -- <sha>`.
To refresh only Angular's snapshot without changing React's files, run
`npm run prepare:templates -- <sha-or-main> angular-generator`.
For a private upstream repository, set `GH_TOKEN` to a token with contents-read
access to that repository. Releases reuse `CI_PAT`, which must have contents-read
access to the upstream repository. Trusted CI runs reuse the same token.
Fork PR workflows do not receive this secret, so this build job only runs on
trusted pushes and same-repository PRs. For a fork PR, a maintainer must review
the commit and mirror its exact SHA to a temporary upstream branch to run trusted
CI before merging. Missing access in a trusted run fails explicitly rather than
packaging an outdated hook.

Downloaded files live in Git-ignored `files-upstream` directories and are copied
into both npm packages by an explicit step after compilation. Nx hashes their contents explicitly, including during
the release rebuild. The packaged `provenance.json` records the upstream commit,
source path and SHA-256 checksum. Downloaded templates must not be committed.
Builds and generators reject unversioned placeholders even when their checksum
matches. Shared-hook tests require the real prepared Angular snapshot.

New Angular, NgRx, standalone NgRx and React repositories install Husky quality
guardrails by default. See the
[pre-commit guide](docs/modules/onecx-nx-plugins/pages/ngrx/pre-commit-validation.adoc)
for the generated scripts and optional secret/commit-message checks.

Generated Angular applications pin `@angular-devkit/build-angular` to 22.2.3
and its matching Webpack 5.111.0. Later builder patches select Webpack 5.112,
whose runtime hashing API is incompatible with the current enhanced federation
plugin. Upgrade this build-tool pair together only after the generated application
builds pass. Runtime peers required by OneCX libraries and their testing support
are declared explicitly so generated builds and tests do not depend on accidental
transitive installation.

Angular components generated by all Angular presets and page/dialog generators
are standalone. Each component owns its template imports; component tests import
the component rather than declaring it. All generated components explicitly use
`OnPush` for Angular 22, and NgRx-page effects use `inject()` for dependency injection.
Generated lint enforces the standalone convention.
The `standalone-ngrx` flavor still means the OneCX standalone development shell;
all Angular flavors now use standalone components.

OneCX remote registration/bootstrap and NgRx lazy feature wiring retain their
NgModule adapters. Keep those integration contracts when extending a generated
application. Each Angular app includes an `AGENTS.md` pointing to a bundled
`best-practices.md` snapshot of [Angular's AI guidance](https://angular.dev/ai/develop-with-ai),
with its MIT license and attribution. Agents can read the guidance without network
access. The `AGENTS.md` compatibility rules take precedence over newer upstream
recommendations, including the explicit `OnPush` setting required before Angular 22.

Angular and React applications include testing and clean-code instructions in
`AGENTS.md`. Selecting GitHub Copilot for React adds its other configuration and
more React-specific guidance to that file.

To use the created generator locally, you can use [Verdaccio](https://verdaccio.org/) which provides a local registry for npm packages.
For Angular dependency or bootstrap changes, publish `generator-utils`,
`angular-generator`, and `create-workspace` together at the same local version
and create a fresh workspace. Copying build output into an existing application's
`node_modules` does not validate bootstrap dependency resolution.

### Setup a local Verdaccio Registry

Open a new terminal session and install and start the Verdaccio server within it.

To install & run Verdaccio in Docker use:

```
docker pull verdaccio/verdaccio
docker run -it --rm --name verdaccio -p 4873:4873 verdaccio/verdaccio
```

Alternatively, the package can also be installed using `npm -g`

```
npm install -g verdaccio
```

Start with

```
verdaccio
```

Now Verdaccio local registry is running, see in web-browser `http://localhost:4873/` - should be empty.

Then add a local user with: `npm adduser --registry http://localhost:4873/` and login.

Use `admin` as user name, enter password/email as you want. Onece done you are logged in and ready to publish something.

### Publish Packages to local Registry

It is recommended to modify the version of the package so it is easier for usage this version later on.

Navigate to the package you want to use (e.g. in `./dist/angular-generator`) and change the `version` in the `package.json` temporarily to something like `0.0.X-local`.

Build the generator locally with:

```
npm run build
```

Next navigate to the created package (e.g. in `./dist/angular-generator`) and publish it:

```
npm publish --registry http://localhost:4873/ --tag latest
```

Go to your web-browser and open `http://localhost:4873/` to validate if your image is shown there, with correct version.

### Unpublish Packages to local Registry

To avoid a conflict when republishing, you must unpublish the package beforehand.

Execute from directory where the package is:

```
npm unpublish --registry http://localhost:4873/
```

You will see in web browser that your local version is gone (may replaced by the latest version).

### Use a Package from local Registry

Use the locally registered package for a generator step.
Here the example for **create-workspace**, replace the placeholders accordingly:

```
npm_config_registry=https://localhost:4873 npx @onecx/create-workspace@<version-label> ngrx <workspace-name>
```

### Alternative: Install the package

Install the package in your local project with:

```
npm i @onecx/angular-generator:0.0.X-local --registry http://localhost:4873
```

And then you can use it, for example, to generate a feature:

```
nx g @onecx/angular-generator:feature <feature-name>
```

### Alternative: Copy into node_modules

Copy the build library into your local project `node_modules` folder:

```
npm run build && cp -r dist/angular-generator/* ../path/to/test-project/node_modules/@onecx/angular-generator
```

## Generator Options & Parameters

In order to add a new parameter / option to the generator you need to do the following:

First, you have to add the option to the `schema.d.ts` file.
Example:

```
export interface SearchGeneratorSchema {
  featureName: string;
  customizeNamingForAPI: boolean;
  newOption: string;
}
```

Next, you need to add the option to the parameters in your generator, when calling `processParams(PARAMETERS)`:

```
{
    key: 'newOption',
    type: 'string',
    required: true,
    default: 'default_value',
    prompt: 'Please provide a name for the element:',
},
```

When using `type: 'select'` you need to specify `choices` as well.

Now you can access `options.newOption` in all generator methods.
The properties for the parameter are:

- `key`: needs to be identical with the key in `SearchGeneratorSchema`
- `type`: text, boolean, number and select are supported for now
- `required`: always: needs to provided via cli-parameter or interactive (no default used), interactive: in CLI either via cli-parameter or default used and asked in interactive
- `default`: a default value (if required == interactive and not provided via cli-parameter, default will be used), can be static value or callback provided with current values set
- `prompt`: if not provided via cli-parameter and required is true, this will be prompted to the user
- `showInSummary`: if set to true, the respective option will be shown in a summary and can be edited again if required
- `showRules`: if set to true, the respective option will only be shown if all provided rules apply (see more in the section about rules)

### Show Rules

For each option, you can define rules that configure if an option is displayed or not. Each option has two attributes:

- `showIf(values)`: a callback that needs to return whether the respective option should be shown or not. Values or all inputs that were provided before

All cli-parameters can be provided via `--<key> <value>`.

### `safeReplace` - Safe Content Replacement

The `safeReplace` function enables safe and controlled text replacements within files in an Nx workspace. It ensures that modifications are applied correctly, prevents unintended duplicate replacements, and logs failures when they occur.

#### Function Signature

```typescript
function safeReplace(
  goal: string,
  file: string,
  find: string | RegExp | (string | RegExp)[],
  replaceWith: string | string[],
  tree: Tree,
): void;
```

#### Parameters

| Parameter     | Type                                             | Description                                                                            |
| ------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `goal`        | `string`                                         | A description of the purpose of the replacement (e.g. "Adapt feature reducer").        |
| `file`        | `string`                                         | The path to the file where replacements should be performed.                           |
| `find`        | `string` \| `RegExp` \| (`string` \| `RegExp`)[] | The pattern(s) to search for (can be a string, regex, or an array of strings/regexes). |
| `replaceWith` | `string` \| `string[]`                           | The replacement string(s) (can be a single string or an array).                        |
| `tree`        | `Tree`                                           | The Nx Tree object representing the file system.                                       |

#### Example Usage

```typescript
safeReplace(
  "Adapt feature reducer",
  "src/app/example/example.reducers.ts",
  [/^/, ">({"],
  [
    "import { exampleDetailsReducer } from './pages/example-details/example-details.reducers';",
    ">({
      details: exampleDetailsReducer,"
  ],
  tree
);
```

#### Using Regular Expressions

find: [/^/] → This regex matches the beginning of the file, allowing you to prepend content.

find: [/somePattern/] → Searches for a specific pattern in the file content.
