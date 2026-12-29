import { Tree, updateJson } from '@nx/devkit';

/** Nx packages that dependencies of the app require in an older version. */
const NX_PACKAGES = [
  'devkit',
  'eslint',
  'eslint-plugin',
  'js',
  'react',
  'vite',
  'web',
];

/**
 * Lifts transitive dependencies to versions without known vulnerabilities.
 * Remove an entry once no dependency asks for a vulnerable version anymore.
 */
const PATCHED_VERSIONS = {
  axios: '^1.22.0',
  'brace-expansion@^5': '^5.0.12',
  'css-what': '^8.1.0',
  domutils: '^4.1.0',
  'follow-redirects': '^1.16.2',
  'form-data@^4': '^4.0.6',
  'minimatch@^9': '9.0.9',
  'semver@^7': '^7.8.6',
  'smol-toml': '^1.9.0',
  tmp: '^0.2.7',
};

export function addSecurityOverrides(tree: Tree, nxVersion: string): void {
  updateJson(tree, 'package.json', (pkgJson) => {
    pkgJson.overrides = {
      ...pkgJson.overrides,
      ...Object.fromEntries(
        NX_PACKAGES.map((name) => [`@nx/${name}`, nxVersion])
      ),
      ...PATCHED_VERSIONS,
    };
    return pkgJson;
  });
}
