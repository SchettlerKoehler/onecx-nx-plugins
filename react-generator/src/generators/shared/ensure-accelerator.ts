import { generateFiles, joinPathFragments, Tree } from '@nx/devkit';
import ora = require('ora');

/**
 * The search, page and details generators share the accelerator components;
 * the first one scaffolds them, so that each works on its own.
 */
export function ensureAccelerator(
  tree: Tree,
  variables: object,
  spinner: ora.Ora
): void {
  if (tree.exists('src/components/accelerator/index.ts')) {
    spinner.info(
      'Skipping shared accelerator generation because src/components/accelerator already exists.'
    );
    return;
  }
  generateFiles(
    tree,
    joinPathFragments(
      __dirname,
      '../search/files/react/src/components/accelerator'
    ),
    'src/components/accelerator',
    { ...variables }
  );
}
