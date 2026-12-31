import {
  addDependenciesToPackageJson,
  generateFiles,
  Tree,
  updateJson,
} from '@nx/devkit';
import { readFileSync } from 'fs';
import { join } from 'path';
import { CiOptions, configureCi } from '../ci/configure-ci';

/**
 * The frameworks whose applications can be mutation tested: their tests run
 * with Vitest and `files/<framework>/tools/mutation-scope.cjs` tells what to
 * mutate.
 */
export type MutationFramework = 'angular' | 'react';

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

function addReadmeSection(tree: Tree): void {
  const section = readFileSync(join(__dirname, 'readme.md'), 'utf8');
  const readme = tree.read('README.md', 'utf8') ?? '';
  tree.write('README.md', `${readme.trimEnd()}\n\n${section}`.trimStart());
}

/**
 * Adds mutation testing with Stryker to a new application: the `test:mutation`
 * script, the tools that check the changes of a branch and a section in the
 * README.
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
  addReadmeSection(tree);
}

/** Sets up mutation testing in a new application, then its CI, which runs it. */
export function configureMutationTestingAndCi(
  tree: Tree,
  options: CiOptions
): void {
  configureMutationTesting(tree, options.framework);
  configureCi(tree, options);
}
