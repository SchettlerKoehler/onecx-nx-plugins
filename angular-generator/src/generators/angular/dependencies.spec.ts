import { Tree, readJson, updateJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';

import ngrxGenerator from '../ngrx/generator';
import { ANGULAR_VERSION, addGeneratorDependencies } from './dependencies';

/**
 * NgRx versions independently of Angular. This is a published release of the
 * line supporting Angular 22; an Angular patch version such as 22.2.x is not.
 */
const PUBLISHED_NGRX_RANGE = '^22.0.1';

describe('NgRx versions of the generated application', () => {
  it('are installable when declared by the angular generator', () => {
    const tree = createTreeWithEmptyWorkspace();

    addGeneratorDependencies(tree, { name: 'test-app', standalone: false });

    expectInstallableNgrx(tree);
  });

  it('are installable when the ngrx generator extends an existing app', async () => {
    const tree = createTreeWithEmptyWorkspace();

    await ngrxGenerator(tree, { name: 'test-app', skipInitAngular: true });

    expectInstallableNgrx(tree);
  });
});

function expectInstallableNgrx(tree: Tree): void {
  const ranges = Object.entries<string>(
    readJson(tree, 'package.json').dependencies
  ).filter(([name]) => name.startsWith('@ngrx/'));

  expect(ranges.map(([name]) => name)).toContain('@ngrx/operators');
  expect(ranges).toHaveLength(6);
  for (const [name, range] of ranges) {
    expect([name, range]).toEqual([name, PUBLISHED_NGRX_RANGE]);
  }
}

it('given the builder schematics, when dependencies are declared, then only patch updates are allowed', () => {
  const tree = createTreeWithEmptyWorkspace();

  addGeneratorDependencies(tree, { name: 'test-app', standalone: false });

  expect(
    readJson(tree, 'package.json').devDependencies['@schematics/angular']
  ).toBe(`~${ANGULAR_VERSION.replace('^', '')}`);
});

describe('known vulnerabilities of the generated application', () => {
  it('given dependencies are declared, when npm resolves them, then vulnerable ranges are overridden', () => {
    const tree = createTreeWithEmptyWorkspace();

    addGeneratorDependencies(tree, { name: 'test-app', standalone: false });

    const manifest = readJson(tree, 'package.json');
    expect(manifest.overrides).toMatchObject({
      'websocket-driver@<0.8.3': '^0.8.3',
      'minimatch@^11.0.0': '11.0.30',
      'jest-config': { glob: '^15.0.14' },
      '@openapitools/openapi-generator-cli': { glob: '^15.0.14' },
      '@isaacs/nonrecursive-glob-match': '^1.1.11',
      '@module-federation/dts-plugin': { ws: '^8.23.3' },
      '@rspack/dev-server': { 'webpack-dev-server': '^5.2.6' },
    });
    expect(manifest.devDependencies['@angular-devkit/build-angular']).toBe(
      '22.3.2'
    );
    expect(manifest.devDependencies['angular-eslint']).toBe('22.9.0');
  });

  it('given an app, when dependencies are declared, then it gets the Vitest stack and no Jest', () => {
    const tree = createTreeWithEmptyWorkspace();

    addGeneratorDependencies(tree, { name: 'test-app', standalone: false });

    const { devDependencies } = readJson(tree, 'package.json');
    expect(devDependencies).toMatchObject({
      vitest: '^4.1.7',
      '@vitest/coverage-v8': '^4.1.7',
      '@analogjs/vite-plugin-angular': '~3.2.1',
      '@nx/vitest': '24.2.1',
    });
    expect(Object.keys(devDependencies).join()).not.toContain('jest');
    // npm 10 needs one range for the dependency and for the peers of others.
    expect(readJson(tree, 'package.json').overrides.vitest).toBe(
      devDependencies.vitest
    );
  });

  it('given the app already overrides a package, when dependencies are declared, then that override is kept', () => {
    const tree = createTreeWithEmptyWorkspace();
    updateJson(tree, 'package.json', (json) => ({
      ...json,
      overrides: { 'left-pad': '1.3.0' },
    }));

    addGeneratorDependencies(tree, { name: 'test-app', standalone: false });

    expect(readJson(tree, 'package.json').overrides).toHaveProperty(
      'left-pad',
      '1.3.0'
    );
  });

  it('given dependents written for an old glob, when dependencies are declared, then glob is not raised for them', () => {
    const tree = createTreeWithEmptyWorkspace();

    addGeneratorDependencies(tree, { name: 'test-app', standalone: false });

    expect(readJson(tree, 'package.json').overrides).not.toHaveProperty('glob');
  });
});
