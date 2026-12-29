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
  svgo: { 'css-what': '^8.1.0' },
  'follow-redirects': '^1.16.2',
  'form-data@^4': '^4.0.6',
  'minimatch@^9': '9.0.9',
  'semver@^7': '^7.8.6',
  'smol-toml': '^1.9.0',
  tmp: '^0.2.7',
};

/** npm rejects an override that differs from the app's own dependency. */
export function addSecurityOverrides(tree: Tree): void {
  updateJson(tree, 'package.json', (pkgJson) => {
    const direct = { ...pkgJson.dependencies, ...pkgJson.devDependencies };
    pkgJson.overrides = {
      ...pkgJson.overrides,
      ...Object.fromEntries(
        Object.entries(PATCHED_VERSIONS).map(([name, patched]) => [
          name,
          direct[name] ?? patched,
        ])
      ),
    };
    return pkgJson;
  });
}
