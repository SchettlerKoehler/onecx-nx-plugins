import { Tree, updateJson } from '@nx/devkit';

/**
 * Transitive packages with known vulnerabilities whose dependents do not allow
 * the fixed release yet. Keys match only the vulnerable versions where npm 10
 * can handle that; remove an entry once `npm audit` of a fresh app is clean
 * without it.
 */
const SECURITY_OVERRIDES = {
  // per dependent: glob 15 breaks dependents written for glob 8 or older, and a
  // version range in the key makes npm 10 reject the lockfile in `npm ci`
  'archiver-utils': { glob: '^15.0.14' },
  'jest-config': { glob: '^15.0.14' },
  'jest-runtime': { glob: '^15.0.14' },
  '@jest/reporters': { glob: '^15.0.14' },
  'test-exclude': { glob: '^15.0.14' },
  // pins glob 14.0.9, which is vulnerable
  '@openapitools/openapi-generator-cli': { glob: '^15.0.14' },
  // nx pins 1.1.0, which is vulnerable
  '@isaacs/nonrecursive-glob-match': '^1.1.11',
  'http-proxy-middleware@>=4.0.0 <4.2.2': '^4.2.2',
  'minimatch@>=7.0.0 <11.0.0': '^11.0.30',
  // Nx packages declare exactly 11.0.8, which is vulnerable; this replaces it.
  'minimatch@^11.0.0': '11.0.30',
  'parse5@>=7.0.0 <8.1.1': '^8.1.1',
  'semver@>=7.0.0 <7.8.6': '^7.8.6',
  'terser@>=5.0.0 <5.51.3': '^5.51.4',
  'unzipper@<=0.12.4': '^0.12.5',
  'uuid@<11.1.1': '^11.1.1',
  // only this dependent pins a vulnerable version; a version range as the key
  // makes npm 10 reject the lockfile in `npm ci`
  '@rspack/dev-server': { 'webpack-dev-server': '^5.2.6' },
  'websocket-driver@<0.8.3': '^0.8.3',
  // pins ws 8.23.1, which is vulnerable
  '@module-federation/dts-plugin': { ws: '^8.23.3' },
};

export function addSecurityOverrides(tree: Tree): void {
  updateJson(tree, 'package.json', (json) => {
    json.overrides = { ...SECURITY_OVERRIDES, ...json.overrides };
    return json;
  });
}
