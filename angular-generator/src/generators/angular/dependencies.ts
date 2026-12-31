import { Tree, addDependenciesToPackageJson, updateJson } from '@nx/devkit';

import { AngularGeneratorSchema } from './schema';
import { addSecurityOverrides } from './security-overrides';

const ONECX_LIBRARY_VERSION = '^9.2.0';
const OPTIMUS_VERSION = '^2.0.2';
export const ANGULAR_VERSION = '^22.2.3';
const NX_VERSION = '24.2.1';
// The same line as in generated React apps.
const VITEST_VERSION = '^4.1.7';
// NgRx releases independently of Angular, so ANGULAR_VERSION does not apply.
export const NGRX_VERSION = '^22.0.1';

/**
 * The dependencies the generated application declares, grouped by what they
 * are used for so the generator itself stays within the file length budget.
 */
export function addGeneratorDependencies(
  tree: Tree,
  options: AngularGeneratorSchema
): void {
  addDependenciesToPackageJson(tree, runtimeDependencies(options), {
    ...buildDependencies(),
    ...toolingDependencies(),
    ...testDependencies(),
  });
  addSecurityOverrides(tree);
  pinVitestPeers(tree);
}

/**
 * Without this, npm 10 resolves the open `vitest` peer ranges of other packages
 * to a newer major and crashes ("reading 'edgesOut'"). npm only accepts the
 * override when its range equals the one of the direct dependency.
 */
function pinVitestPeers(tree: Tree): void {
  updateJson(tree, 'package.json', (json) => {
    json.overrides = { ...json.overrides, vitest: VITEST_VERSION };
    return json;
  });
}

function runtimeDependencies(
  options: AngularGeneratorSchema
): Record<string, string> {
  return {
    ...oneCxLibraryDependencies(options),
    ...platformDependencies(),
    ...angularRuntimeDependencies(),
  };
}

function oneCxLibraryDependencies(
  options: AngularGeneratorSchema
): Record<string, string> {
  return {
    ...familyDependencies(ONECX_PACKAGES, '@onecx/', ONECX_LIBRARY_VERSION),
    ...(options.standalone
      ? { '@onecx/angular-standalone-shell': ONECX_LIBRARY_VERSION }
      : {}),
    '@ngx-translate/core': '^17.0.0',
    '@ngx-translate/http-loader': '^17.0.0',
    '@module-federation/enhanced': '^2.9.2',
  };
}

/** The runtime packages that are not part of the OneCX, Angular or ngRx families. */
function platformDependencies(): Record<string, string> {
  return {
    '@ngneat/until-destroy': '^10.0.0',
    'ngrx-store-localstorage': '^20.1.0',
    '@webcomponents/webcomponentsjs': '^2.8.0',
    'zone.js': '~0.16.0',
  };
}

function angularRuntimeDependencies(): Record<string, string> {
  return {
    ...familyDependencies(ANGULAR_PACKAGES, '@angular/', ANGULAR_VERSION),
    ...familyDependencies(NGRX_PACKAGES, '@ngrx/', NGRX_VERSION),
    ...familyDependencies(OPTIMUS_PACKAGES, '@openng/', OPTIMUS_VERSION),
    ...uiDependencies(),
  };
}

/** The styling, charting and utility libraries the generated app bundles. */
function uiDependencies(): Record<string, string> {
  return {
    '@openng/icons': '^1.0.0',
    tailwindcss: '^4.1.0',
    '@tailwindcss/postcss': '^4.1.0',
    // @onecx/build-utils' MergeGlobalCssPlugin resolves webpack-sources lazily
    // (optional peer dep, not auto-installed), so the generated app installs it.
    'webpack-sources': '^3.2.3',
    '@protobi/exceljs': '^4.4.0-protobi.9',
    'chart.js': '^4.4.3',
    'd3-scale-chromatic': '^3.1.0',
    // Imported directly by the generated search navigation; the copy the
    // OneCX libraries hoist is not part of their public dependency contract.
    'fast-deep-equal': '^3.1.3',
    ngxtension: '^7.1.0',
    'ts-semaphore': '^1.0.0',
  };
}

function buildDependencies(): Record<string, string> {
  return {
    '@onecx/build-utils': ONECX_LIBRARY_VERSION,
    '@onecx/angular-testing': ONECX_LIBRARY_VERSION,
    ...familyDependencies(NX_PLUGINS, '', NX_VERSION),
    '@rspack/core': '1.6.8',
    '@rspack/cli': '1.6.8',
    'webpack-merge': '^5.8.0',
    // Angular Rspack uses Babel 7; Angular's builders install Babel 8 locally.
    '@babel/core': '^7.29.6',
    '@types/node': '^22.12.0',
    '@openapitools/openapi-generator-cli': '^2.16.3',
    'ngx-translate-testing': '^7.0.0',
    '@schematics/angular': `~${ANGULAR_VERSION.substring(1)}`,
    '@swc-node/register': '~1.11.1',
    '@swc/core': '~1.15.8',
    ...familyDependencies(
      ANGULAR_BUILDER_PACKAGES,
      '@angular/',
      ANGULAR_VERSION
    ),
    '@angular-devkit/core': ANGULAR_VERSION,
    '@angular-devkit/schematics': ANGULAR_VERSION,
    // Pinned: older builders pull vulnerable build tools.
    '@angular-devkit/build-angular': '22.3.2',
  };
}

function toolingDependencies(): Record<string, string> {
  return {
    ...familyDependencies(ANGULAR_ESLINT_PACKAGES, '', '22.9.0'),
    '@eslint/js': '^9.8.0',
    '@nx/eslint': NX_VERSION,
    '@nx/eslint-plugin': NX_VERSION,
    eslint: '^9.28.0',
    'eslint-config-prettier': '^10.0.0',
    'eslint-plugin-import': '2.31.0',
    'eslint-plugin-prettier': '^5.2.1',
    prettier: '^3.5.3',
    typescript: '~6.0.2',
    ...familyDependencies(
      ['eslint-plugin', 'parser', 'utils'],
      '@typescript-eslint/',
      '^8.33.1'
    ),
    'typescript-eslint': '^8.33.1',
  };
}

function testDependencies(): Record<string, string> {
  return {
    vitest: VITEST_VERSION,
    '@vitest/coverage-v8': VITEST_VERSION,
    jsdom: '^26.1.0',
    // 3.x is the line whose peers include Angular 22.
    '@analogjs/vite-plugin-angular': '~3.2.1',
    '@analogjs/vitest-angular': '~3.2.1',
    '@nx/vitest': NX_VERSION,
    'vitest-sonar-reporter': '^3.0.0',
    nx: NX_VERSION,
    'sonar-scanner': '^3.1.0',
  };
}

function familyDependencies(
  names: string[],
  prefix: string,
  version: string
): Record<string, string> {
  return Object.fromEntries(names.map((name) => [`${prefix}${name}`, version]));
}

const ONECX_PACKAGES = [
  'accelerator',
  'angular-accelerator',
  'angular-auth',
  'angular-remote-components',
  'angular-webcomponents',
  'angular-utils',
  'integration-interface',
  'angular-integration-interface',
  'ngrx-accelerator',
  'ngrx-integration-interface',
];

const OPTIMUS_PACKAGES = [
  'optimus-ui',
  'optimus-ui-themes',
  'optimus-ui-locale',
  'optimus-ui-tailwindcss',
];

const ANGULAR_PACKAGES = [
  'animations',
  'cdk',
  'common',
  'compiler',
  'core',
  'elements',
  'forms',
  'platform-browser',
  'platform-browser-dynamic',
  'router',
];

const NGRX_PACKAGES = [
  'component',
  'effects',
  'operators',
  'router-store',
  'store',
  'store-devtools',
];

const NX_PLUGINS = [
  '@nx/angular',
  '@nx/devkit',
  '@nx/js',
  '@nx/web',
  '@nx/workspace',
  '@nx/plugin',
  '@nx/module-federation',
  '@nx/rspack',
  '@nx/angular-rspack',
];

const ANGULAR_BUILDER_PACKAGES = [
  'build',
  'localize',
  'cli',
  'compiler-cli',
  'language-service',
];

const ANGULAR_ESLINT_PACKAGES = [
  'angular-eslint',
  '@angular-eslint/builder',
  '@angular-eslint/eslint-plugin',
  '@angular-eslint/eslint-plugin-template',
  '@angular-eslint/schematics',
  '@angular-eslint/template-parser',
];
