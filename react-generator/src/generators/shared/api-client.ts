import {
  addDependenciesToPackageJson,
  generateFiles,
  joinPathFragments,
  readJson,
  Tree,
  updateJson,
} from '@nx/devkit';

import { overrideWithDirectDependency } from '../react/utils/package-json.utils';

export const AXIOS_VERSION = '^1.22.0';

/**
 * Prepares the application for calling its BFF: the client is generated with
 * axios and configured once in `src/api/client.ts`.
 */
export function ensureApiClient(tree: Tree): void {
  if (!tree.exists('src/api/client.ts')) {
    generateFiles(tree, joinPathFragments(__dirname, './api-client'), '.', {});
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
  addDependenciesToPackageJson(tree, { axios: AXIOS_VERSION }, {});
  // the app may already depend on a newer version than the one overridden
  if (readJson(tree, 'package.json').overrides?.axios) {
    overrideWithDirectDependency(tree, 'axios');
  }
}
