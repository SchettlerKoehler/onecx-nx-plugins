import { GeneratorCallback, Tree } from '@nx/devkit';
import type { SpecFeature } from '@onecx/generator-utils/src/lib/spec';

import createUpdateGenerator from '../create-update/generator';
import deleteGenerator from '../delete/generator';
import detailsGenerator from '../details/generator';
import featureGenerator from '../feature/generator';
import ngrxPageGenerator from '../ngrx-page/generator';
import searchGenerator from '../search/generator';

type PageGenerator = (tree: Tree, options: never) => Promise<GeneratorCallback>;

const PAGE_GENERATORS: Record<string, PageGenerator> = {
  search: searchGenerator,
  details: detailsGenerator,
  'create-update': createUpdateGenerator,
  delete: deleteGenerator,
  'ngrx-page': ngrxPageGenerator,
};

/**
 * Runs the generators of a checked spec on one tree. Their tasks are dropped:
 * the caller installs and runs apigen once for all of them.
 */
export async function writeFeatures(
  tree: Tree,
  features: SpecFeature[]
): Promise<void> {
  for (const { name, resource, exists, pages } of features) {
    if (!exists) {
      await featureGenerator(tree, {
        name,
        resource,
        nonInteractive: true,
      } as never);
    }
    for (const { type, ...options } of pages) {
      await PAGE_GENERATORS[type](tree, {
        ...options,
        featureName: name,
        nonInteractive: true,
      } as never);
    }
  }
}
