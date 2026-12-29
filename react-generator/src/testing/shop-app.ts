import { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';

import detailsGenerator from '../generators/detail/generator';
import featureGenerator from '../generators/feature/generator';
import pageGenerator from '../generators/page/generator';
import reactGenerator from '../generators/react/generator';
import searchGenerator from '../generators/search/generator';

export const ROUTER = 'src/router.tsx';
export const SEARCH_PAGE = 'src/pages/book/book-search/book-search.page.tsx';

export const read = (tree: Tree, path: string) =>
  tree.read(path, 'utf8') as string;
export const feature = (tree: Tree, name = 'book', options: object = {}) =>
  featureGenerator(tree, { name, ...options } as never);
export const search = (tree: Tree, options: object = {}) =>
  searchGenerator(tree, { featureName: 'book', ...options } as never);
export const details = (tree: Tree) =>
  detailsGenerator(tree, { featureName: 'book' } as never);
export const page = (tree: Tree) =>
  pageGenerator(tree, {
    featureName: 'book',
    pageName: 'Summary',
    pageTitle: 'Summary',
  });

/** A shop app with the feature `book`. */
export async function createShopApp(): Promise<Tree> {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await reactGenerator(tree, { name: 'shop' });
  await feature(tree);
  return tree;
}
