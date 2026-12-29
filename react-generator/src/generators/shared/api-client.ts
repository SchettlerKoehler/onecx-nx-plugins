import {
  addDependenciesToPackageJson,
  generateFiles,
  joinPathFragments,
  Tree,
  updateJson,
} from '@nx/devkit';

/**
 * Prepares the application for calling its BFF: the client is generated with
 * axios and configured once in `src/api/client.ts`.
 */
export function ensureApiClient(tree: Tree): void {
  if (!tree.exists('src/api/client.ts')) {
    generateFiles(
      tree,
      joinPathFragments(__dirname, './api-client'),
      '.',
      {}
    );
  }
  updateJson(tree, 'package.json', (pkg) => {
    if (pkg.scripts?.apigen) {
      pkg.scripts.apigen = pkg.scripts.apigen.replace(
        '-g typescript-fetch',
        '-g typescript-axios'
      );
    }
    return pkg;
  });
  addDependenciesToPackageJson(tree, { axios: '^1.22.0' }, {});
}
