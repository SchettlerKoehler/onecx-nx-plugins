/** @jest-environment node */
import type { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import createUpdateGenerator from '../create-update/generator';
import deleteGenerator from '../delete/generator';
import detailsGenerator from '../details/generator';
import { bookOptions, generateBookWorkflow } from './book-workflow.test-utils';
import { duplicatedDeclarations } from './duplicate-declarations.test-utils';

const createUpdateOptions = {
  ...bookOptions,
  createRequestName: 'CreateBookRequest',
  createResponseName: 'CreateBookResponse',
  createRequestPropertyName: 'createBookRequest',
  createResponsePropertyName: 'createBookResponse',
  updateRequestPropertyName: 'updateBookRequest',
  updateResponsePropertyName: 'updateBookResponse',
};

const detailsOptions = {
  ...bookOptions,
  getResponseName: 'GetBookResponse',
  editMode: true,
  allowDelete: true,
};

const reruns: [string, (tree: Tree) => Promise<unknown>][] = [
  ['create-update', (tree) => createUpdateGenerator(tree, createUpdateOptions)],
  ['delete', (tree) => deleteGenerator(tree, bookOptions)],
  ['details', (tree) => detailsGenerator(tree, detailsOptions)],
];

const argv = process.argv;
beforeAll(() => {
  process.argv = [...argv, '--non-interactive', '--resource', 'Book'];
});
afterAll(() => {
  process.argv = argv;
});

it.each(reruns)(
  'given an app with %s applied, when it runs again, then nothing is declared twice',
  async (_name, rerun) => {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    await generateBookWorkflow(tree);
    await deleteGenerator(tree, bookOptions);

    await rerun(tree);

    expect(duplicatedDeclarations(tree)).toEqual([]);
  },
  120_000
);
