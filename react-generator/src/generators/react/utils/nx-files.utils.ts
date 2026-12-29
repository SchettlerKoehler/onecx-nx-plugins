import { removeDependenciesFromPackageJson, Tree } from '@nx/devkit';

/**
 * Removes what the Nx application generator writes and the app replaces:
 * it has its own `vite.config.ts` and `eslint.config.js`.
 */
export function removeReplacedNxFiles(tree: Tree): void {
  tree.delete('vite.config.mts');
  tree.delete('eslint.config.mjs');
  removeDependenciesFromPackageJson(tree, [], ['vite-tsconfig-paths']);
}
