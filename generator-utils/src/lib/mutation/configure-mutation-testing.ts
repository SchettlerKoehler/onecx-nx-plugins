import {
  addDependenciesToPackageJson,
  generateFiles,
  Tree,
  updateJson,
} from '@nx/devkit';
import { join } from 'path';

/**
 * The frameworks whose applications can be mutation tested: their tests run
 * with Vitest and `files/<framework>/tools/mutation-scope.cjs` tells what to
 * mutate.
 */
export type MutationFramework = 'react';

const DEV_DEPENDENCIES = {
  '@stryker-mutator/core': '^10.2.0',
  '@stryker-mutator/vitest-runner': '^10.2.0',
};

/** Stryker copies the application there and removes the copy after a run. */
const TEMP_DIRECTORY = '.stryker-tmp';

function ignoreTempDirectory(tree: Tree): void {
  for (const file of ['.gitignore', '.gitignore.org', '.prettierignore']) {
    const content = tree.read(file, 'utf8');
    if (content !== null) {
      tree.write(file, `${content.trimEnd()}\n\n${TEMP_DIRECTORY}\n`);
    }
  }
}

/**
 * Adds mutation testing with Stryker to a new application: the `test:mutation`
 * script and the tools that check the changes of a branch.
 * Call it before `configureCi`, which then adds the CI jobs.
 */
export function configureMutationTesting(
  tree: Tree,
  framework: MutationFramework
): void {
  for (const directory of ['common', framework]) {
    generateFiles(tree, join(__dirname, 'files', directory), '.', {});
  }
  addDependenciesToPackageJson(tree, {}, DEV_DEPENDENCIES);
  updateJson(tree, 'package.json', (pkg) => {
    pkg.scripts = { ...pkg.scripts, 'test:mutation': 'stryker run' };
    return pkg;
  });
  ignoreTempDirectory(tree);
}
