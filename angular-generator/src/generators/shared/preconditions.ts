/**
 * Checks a generator runs before it changes anything. Each one throws, so Nx
 * discards the virtual tree and exits with an error.
 */
import { names, readJson, Tree } from '@nx/devkit';

import { featureFile, searchPageFile } from './already-generated';
import { GeneratorStepError } from './generator.utils';

export function assertNgRxProject(tree: Tree): void {
  const { dependencies } = readJson(tree, 'package.json');
  if (!Object.keys(dependencies).some((name) => name.includes('@ngrx/'))) {
    throw new Error('Currently only NgRx projects are supported.');
  }
}

export function assertFeatureExists(tree: Tree, featureName: string): void {
  const moduleFilePath = featureFile(featureName, 'module.ts');
  if (!tree.exists(moduleFilePath)) {
    throw new GeneratorStepError(
      `Feature module not found at ${moduleFilePath}, please generate the feature first!`,
      { stopExecution: true }
    );
  }
}

export function assertNewFeature(tree: Tree, featureName: string): void {
  const directory = `src/app/${names(featureName).fileName}`;
  if (tree.exists(directory) && tree.children(directory).length > 0) {
    throw new Error(`Feature "${featureName}" already exists at ${directory}.`);
  }
}

/** A feature holds one search: its state, reducer and '' route exist once. */
export function assertNewSearch(
  tree: Tree,
  options: { featureName: string; resource: string }
): void {
  const component = searchPageFile(options, 'component.ts');
  if (tree.exists(component)) {
    throw new Error(`The search page already exists at ${component}.`);
  }
  const reducers = tree.read(
    featureFile(options.featureName, 'reducers.ts'),
    'utf8'
  );
  if (/\bsearch:/.test(reducers)) {
    throw new Error(
      `Feature "${options.featureName}" already has a search page. Generate a new feature for "${options.resource}".`
    );
  }
}

export function assertSearchPage(
  tree: Tree,
  options: { featureName: string; resource: string }
): void {
  const page = searchPageFile(options, 'component.html');
  if (!tree.exists(page)) {
    throw new Error(
      `No search page found at ${page}. Generate the search first.`
    );
  }
}

export function isStandaloneApp(tree: Tree): boolean {
  const { dependencies } = readJson(tree, 'package.json');
  return Boolean(dependencies?.['@onecx/angular-standalone-shell']);
}
