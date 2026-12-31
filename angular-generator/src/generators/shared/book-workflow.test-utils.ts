import type { Tree } from '@nx/devkit';
import presetGenerator from '../preset/generator';
import featureGenerator from '../feature/generator';
import searchGenerator from '../search/generator';
import detailsGenerator from '../details/generator';
import createUpdateGenerator from '../create-update/generator';

export const bookOptions = {
  featureName: 'books',
  resource: 'Book',
  customizeNamingForAPI: false,
  serviceName: 'BookAPIService',
  createRequestName: 'CreateBookRequest',
  updateRequestName: 'UpdateBookRequest',
  updateResponseName: 'UpdateBookResponse',
};

export async function generateBookSearch(tree: Tree): Promise<void> {
  await presetGenerator(tree, { name: 'example', flavor: 'ngrx' });
  await featureGenerator(tree, {
    name: 'books',
    resource: 'Book',
    customizeNamingForAPI: false,
    existStrategy: 'skip',
  });
  await searchGenerator(tree, {
    ...bookOptions,
    existStrategy: 'skip',
    searchRequestName: 'SearchBooksRequest',
    searchResponseName: 'SearchBooksResponse',
  });
}

/** Generates the shared book search, details, and create/update workflow. */
export async function generateBookWorkflow(
  tree: Tree,
  details = { editMode: true, allowDelete: true }
): Promise<void> {
  await generateBookSearch(tree);
  await detailsGenerator(tree, {
    ...bookOptions,
    getResponseName: 'GetBookResponse',
    ...details,
  });
  if (!details.editMode) return;
  await createUpdateGenerator(tree, {
    ...bookOptions,
    createRequestName: 'CreateBookRequest',
    createResponseName: 'CreateBookResponse',
    createRequestPropertyName: 'createBookRequest',
    createResponsePropertyName: 'createBookResponse',
    updateRequestPropertyName: 'updateBookRequest',
    updateResponsePropertyName: 'updateBookResponse',
  });
}
