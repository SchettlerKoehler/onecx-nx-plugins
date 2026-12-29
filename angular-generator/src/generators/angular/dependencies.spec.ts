import { Tree, readJson } from '@nx/devkit';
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
