# react-generator

This library was generated with [Nx](https://nx.dev).

## Building

Run `nx build react-generator` to build the library.

## Running unit tests

Run `nx test react-generator` to execute the unit tests via [Jest](https://jestjs.io).

## Installed versions of a generated app

`preset` (also used by `create-workspace`) deletes `package-lock.json` and
`node_modules` before it installs, because npm does not apply the `overrides` of the
app to packages that are already installed. If that install fails, run `npm install`.

## Mutation testing of a generated app

The app generator adds Stryker, `npm run test:mutation` and a changed-line gate
(`tools/mutation.cjs`), see
[Mutation Testing](../docs/modules/onecx-nx-plugins/pages/mutation-testing.adoc).

The generated sources and tests must pass that gate. The workflow
`.github/workflows/mutation-apps.yml` checks this on pull requests and every
night. When you change what a generator writes, add the tests that notice the
changes to it. A new variant of a generator belongs in
`nx-plugin-e2e/mutation/mutation-apps.ts`.
