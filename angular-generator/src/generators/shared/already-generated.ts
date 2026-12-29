import { Tree, names } from '@nx/devkit';

import type { GeneratorStep } from './generator.utils';

interface PageOptions {
  featureName: string;
  resource: string;
}

/** True when a step's output is already in the file, so a rerun must skip it. */
export function isAlreadyGenerated(
  tree: Tree,
  path: string,
  marker: string
): boolean {
  return tree.read(path, 'utf8')?.includes(marker) ?? false;
}

/** Path of a file of the resource's search page, such as `effects.ts`. */
export function searchPageFile(options: PageOptions, suffix: string): string {
  const feature = names(options.featureName).fileName;
  const resource = names(options.resource).fileName;
  return `src/app/${feature}/pages/${resource}-search/${resource}-search.${suffix}`;
}

/** Path of a feature level file, such as `module.ts`. */
export function featureFile(featureName: string, suffix: string): string {
  const feature = names(featureName).fileName;
  return `src/app/${feature}/${feature}.${suffix}`;
}

/** A step that can tell whether an earlier run already made its changes. */
export interface RepeatableStep<T> extends GeneratorStep<T> {
  isApplied(tree: Tree, options: T): boolean;
}

/** Turns the step into one that does nothing when it has already been applied. */
export function skipWhenApplied<T>(step: RepeatableStep<T>): GeneratorStep<T> {
  return {
    getTitle: () => step.getTitle(),
    process: (tree, options) => {
      if (!step.isApplied(tree, options)) step.process(tree, options);
    },
  };
}
