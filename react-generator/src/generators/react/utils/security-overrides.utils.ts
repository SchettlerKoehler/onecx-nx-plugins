import { Tree, updateJson } from '@nx/devkit';

import { AXIOS_VERSION } from '../../shared/api-client';

/**
 * Lifts transitive dependencies to versions without known vulnerabilities.
 * Remove an entry once no dependency asks for a vulnerable version anymore.
 */
const PATCHED_VERSIONS = {
  // nx pins a vulnerable version
  axios: AXIOS_VERSION,
  'brace-expansion@^5': '^5.0.12',
  // new majors, ESM only: Node loads them with require(), as Vite 7's Node range allows
  'css-select': { 'css-what': '^8.1.0', domutils: '^4.1.0' },
  // nx pins 1.1.0, which is vulnerable
  '@isaacs/nonrecursive-glob-match': '^1.1.11',
  // pins glob 14.0.9, which is vulnerable
  '@openapitools/openapi-generator-cli': { glob: '^15.0.14' },
  // pins ws 8.23.1, which is vulnerable
  '@module-federation/dts-plugin': { ws: '^8.23.3' },
  svgo: { 'css-what': '^8.1.0' },
  'follow-redirects': '^1.16.2',
  'form-data@^4': '^4.0.6',
  // nx pins 11.0.8 and others ask for 9 or 10; the patched releases start at
  // 11.0.10 and keep the named exports of those majors. Two keys, because with
  // one key over both majors npm 10 rejects the lockfile in `npm ci`.
  'minimatch@>=7.0.0 <11.0.0': '^11.0.10',
  'minimatch@^11.0.0': '^11.0.10',
  'semver@^7': '^7.8.6',
  'smol-toml': '^1.9.0',
  tmp: '^0.2.7',
};

/** Keeps transitive Nx packages on the Nx version of the app. */
const NX_PACKAGES = [
  'devkit',
  'eslint',
  'eslint-plugin',
  'js',
  'react',
  'vite',
  'vitest',
  'web',
];

/**
 * npm rejects a version override that differs from the app's own dependency; an
 * object only overrides what that dependency itself asks for.
 */
export function addSecurityOverrides(tree: Tree, nxVersion: string): void {
  updateJson(tree, 'package.json', (pkgJson) => {
    const direct = { ...pkgJson.dependencies, ...pkgJson.devDependencies };
    const patched = {
      ...Object.fromEntries(
        NX_PACKAGES.map((name) => [`@nx/${name}`, nxVersion])
      ),
      ...PATCHED_VERSIONS,
    };
    pkgJson.overrides = {
      ...pkgJson.overrides,
      ...Object.fromEntries(
        Object.entries(patched).map(([name, version]) => [
          name,
          typeof version === 'string' ? direct[name] ?? version : version,
        ])
      ),
    };
    return pkgJson;
  });
}
