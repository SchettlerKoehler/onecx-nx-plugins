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
      glob: '^14.0.9',
      '@rspack/dev-server': { 'webpack-dev-server': '^5.2.6' },
    });
    expect(manifest.devDependencies['@angular-devkit/build-angular']).toBe(
      '22.3.2'
    );
    expect(manifest.devDependencies['angular-eslint']).toBe('22.9.0');
  });

  it('given Nx already pinned a vulnerable Jest, when dependencies are declared, then Jest is raised', () => {
    const tree = createTreeWithEmptyWorkspace();
    updateJson(tree, 'package.json', (json) => ({
      ...json,
      devDependencies: {
        jest: '~30.3.0',
        'jest-environment-jsdom': '~30.3.0',
        'jest-util': '~30.3.0',
      },
    }));

    addGeneratorDependencies(tree, { name: 'test-app', standalone: false });

    expect(readJson(tree, 'package.json').devDependencies).toMatchObject({
      jest: '^30.5.2',
      'jest-environment-jsdom': '^30.5.2',
      'jest-util': '^30.5.1',
    });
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

  it.each(['dependencies', 'devDependencies'])(
    'given glob in the %s of the app, when dependencies are declared, then npm gets no contradicting override',
    (section) => {
      const tree = createTreeWithEmptyWorkspace();
      updateJson(tree, 'package.json', (json) => ({
        ...json,
        [section]: { glob: '^10.5.0' },
      }));

      addGeneratorDependencies(tree, { name: 'test-app', standalone: false });

      expect(readJson(tree, 'package.json').overrides).not.toHaveProperty(
        'glob'
      );
    }
  );
});
