import { Tree, updateJson } from '@nx/devkit';

/**
 * Transitive packages with known vulnerabilities whose dependents do not allow
 * the fixed release yet. Each key only matches the vulnerable versions; remove
 * an entry once `npm audit` of a fresh app is clean without it.
 */
const SECURITY_OVERRIDES = {
  'glob@>=9.0.0 <14.0.6': '^14.0.9',
  'http-proxy-middleware@>=4.0.0 <4.2.2': '^4.2.2',
  'minimatch@>=7.0.0 <11.0.0': '^11.0.30',
  // Nx packages declare exactly 11.0.8, which is vulnerable; this replaces it.
  'minimatch@^11.0.0': '11.0.30',
  'parse5@>=7.0.0 <8.1.1': '^8.1.1',
  'semver@>=7.0.0 <7.8.6': '^7.8.6',
  'terser@>=5.0.0 <5.51.3': '^5.51.4',
  'unzipper@<=0.12.4': '^0.12.5',
  'uuid@<11.1.1': '^11.1.1',
  'webpack-dev-server@<=5.2.5': '^5.2.6',
  'websocket-driver@<0.8.3': '^0.8.3',
};

export function addSecurityOverrides(tree: Tree): void {
  updateJson(tree, 'package.json', (json) => {
    json.overrides = { ...SECURITY_OVERRIDES, ...json.overrides };
    return json;
  });
}
