import { readJson, Tree } from '@nx/devkit';
import ora = require('ora');

/** Stops the generator in an app without a React dependency. */
export function assertReactProject(tree: Tree, spinner: ora.Ora): void {
  const { dependencies, devDependencies } = readJson(tree, 'package.json');
  const names = Object.keys({ ...dependencies, ...devDependencies });
  if (!names.some((name) => name.includes('react'))) {
    spinner.fail('Currently only React projects are supported.');
    throw new Error('Currently only React projects are supported.');
  }
}
