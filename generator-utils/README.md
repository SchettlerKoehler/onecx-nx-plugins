# onecx-generator-utils

Shared utility functions used by the OneCX `@onecx/angular-generator` and
`@onecx/react-generator` code generators.

`@nx/devkit` is a peer dependency, supplied by the consuming generator or
workspace. This keeps Angular's Nx 24 dependency out of React's older toolchain.

This library was generated with [Nx](https://nx.dev).

## Mutation testing

`configureMutationTesting` (`src/lib/mutation`) sets up Stryker and the changed-line
gate in a new application; `configureCi` adds the CI jobs if it did.
`files/common` works for any application tested with Vitest. `files/<framework>` holds
what differs, above all `tools/mutation-scope.cjs`: what is a source, a test and
never mutated.

## Building

Run `nx build generator-utils` to build the library.

## Running unit tests

Run `nx test generator-utils` to execute the unit tests via [Jest](https://jestjs.io).
