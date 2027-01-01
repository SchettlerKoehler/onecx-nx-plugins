/** @jest-environment node */
import { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { prompt } from 'enquirer';
import createUpdateGenerator from '../create-update/generator';
import deleteGenerator from '../delete/generator';
import detailsGenerator from '../details/generator';
import featureGenerator from '../feature/generator';
import presetGenerator from '../preset/generator';
import searchGenerator from '../search/generator';
import type { CreateUpdateGeneratorSchema } from '../create-update/schema';
import type { DeleteGeneratorSchema } from '../delete/schema';
import type { DetailsGeneratorSchema } from '../details/schema';
import type { FeatureGeneratorSchema } from '../feature/schema';
import type { SearchGeneratorSchema } from '../search/schema';
import { generateBookSearch } from './book-workflow.test-utils';

jest.mock('enquirer', () => ({ prompt: jest.fn() }));

/** The user answers the questions listed here and accepts every other default. */
function answer(answers: Record<string, unknown>): void {
  jest.mocked(prompt).mockImplementation(async (question) => {
    const { name, initial } = question as { name: string; initial?: unknown };
    return { [name]: answers[name] ?? initial ?? false };
  });
}

function askedQuestions(): string[] {
  return jest
    .mocked(prompt)
    .mock.calls.map(([question]) => (question as { name: string }).name);
}

function options<T>(values: Partial<T>): T {
  return values as T;
}

async function workspace(): Promise<Tree> {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await presetGenerator(tree, { name: 'example', flavor: 'ngrx' });
  return tree;
}

/** A search whose resource has the default name of its feature. */
async function singularSearch(): Promise<Tree> {
  const tree = await workspace();
  await featureGenerator(
    tree,
    options<FeatureGeneratorSchema>({ name: 'book' })
  );
  await searchGenerator(
    tree,
    options<SearchGeneratorSchema>({ featureName: 'book' })
  );
  return tree;
}

async function bookSearch(): Promise<Tree> {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await generateBookSearch(tree);
  return tree;
}

function contract(tree: Tree): string {
  return tree.read('src/assets/api/openapi-bff.yaml', 'utf8') as string;
}

const terminal = Object.getOwnPropertyDescriptor(process.stdin, 'isTTY');
const nxInteractive = process.env['NX_INTERACTIVE'];

/** Generators of the test setup run without a terminal, the one under test with it. */
function useTerminal(): void {
  delete process.env['NX_INTERACTIVE'];
  Object.defineProperty(process.stdin, 'isTTY', {
    configurable: true,
    value: true,
  });
}

beforeEach(() => jest.mocked(prompt).mockReset());

afterEach(() => {
  if (terminal) Object.defineProperty(process.stdin, 'isTTY', terminal);
  else delete (process.stdin as { isTTY?: boolean }).isTTY;
  if (nxInteractive === undefined) delete process.env['NX_INTERACTIVE'];
  else process.env['NX_INTERACTIVE'] = nxInteractive;
});

describe('given a user at a terminal', () => {
  it('when the feature resource is customized, then the contract describes that resource', async () => {
    const tree = await workspace();
    useTerminal();
    answer({ customizeNamingForAPI: true, resource: 'Novel' });

    await featureGenerator(
      tree,
      options<FeatureGeneratorSchema>({ name: 'books' })
    );

    expect(contract(tree)).toContain('Novel:');
  });

  it('when the feature naming is kept, then the resource is not asked for', async () => {
    const tree = await workspace();
    useTerminal();
    answer({});

    await featureGenerator(
      tree,
      options<FeatureGeneratorSchema>({ name: 'books' })
    );

    expect(askedQuestions()).toEqual(['customizeNamingForAPI']);
    expect(contract(tree)).toContain('Books:');
  });

  it('when the search names are customized, then the contract uses them', async () => {
    const tree = await workspace();
    await featureGenerator(
      tree,
      options<FeatureGeneratorSchema>({ name: 'news' })
    );
    useTerminal();
    answer({
      customizeNamingForAPI: true,
      resource: 'News',
      searchRequestName: 'FindNewsRequest',
      searchResponseName: 'FindNewsResponse',
    });

    await searchGenerator(
      tree,
      options<SearchGeneratorSchema>({ featureName: 'news' })
    );

    expect(contract(tree)).toContain('FindNewsRequest:');
    expect(contract(tree)).toContain('FindNewsResponse:');
  });

  it('when the search naming is kept, then only that is asked', async () => {
    const tree = await workspace();
    await featureGenerator(
      tree,
      options<FeatureGeneratorSchema>({ name: 'books' })
    );
    useTerminal();
    answer({});

    await searchGenerator(
      tree,
      options<SearchGeneratorSchema>({ featureName: 'books' })
    );

    expect(askedQuestions()).toEqual(['customizeNamingForAPI']);
    expect(contract(tree)).toContain('SearchBooksRequest:');
  });

  it('when the names of an editable details page are customized, then the contract uses them', async () => {
    const tree = await bookSearch();
    useTerminal();
    answer({
      customizeNamingForAPI: true,
      resource: 'Book',
      getResponseName: 'ReadBookResponse',
      editMode: true,
      updateRequestName: 'ChangeBookRequest',
      updateResponseName: 'ChangeBookResponse',
    });

    await detailsGenerator(
      tree,
      options<DetailsGeneratorSchema>({ featureName: 'books' })
    );

    expect(contract(tree)).toContain('ReadBookResponse:');
    expect(contract(tree)).toContain('ChangeBookRequest:');
  });

  it('when a read only details page is customized, then no update names are asked', async () => {
    const tree = await bookSearch();
    useTerminal();
    answer({ customizeNamingForAPI: true, resource: 'Book' });

    await detailsGenerator(
      tree,
      options<DetailsGeneratorSchema>({ featureName: 'books' })
    );

    expect(askedQuestions()).not.toContain('updateRequestName');
    expect(contract(tree)).not.toContain('UpdateBookRequest:');
  });

  it('when the details naming is kept, then only the page options are asked', async () => {
    const tree = await bookSearch();
    useTerminal();
    answer({});

    await detailsGenerator(
      tree,
      options<DetailsGeneratorSchema>({ featureName: 'books' })
    );

    expect(askedQuestions()).toEqual([
      'customizeNamingForAPI',
      'editMode',
      'allowDelete',
      'adapt',
    ]);
  });

  it('when the create and update names are customized, then the contract uses them', async () => {
    const tree = await bookSearch();
    useTerminal();
    answer({
      customizeNamingForAPI: true,
      resource: 'Book',
      createRequestName: 'AddBookRequest',
      createResponseName: 'AddBookResponse',
      updateRequestName: 'ChangeBookRequest',
      updateResponseName: 'ChangeBookResponse',
    });

    await createUpdateGenerator(
      tree,
      options<CreateUpdateGeneratorSchema>({ featureName: 'books' })
    );

    expect(contract(tree)).toContain('AddBookRequest:');
    expect(contract(tree)).toContain('ChangeBookResponse:');
  });

  it('when the create and update naming is kept, then only that is asked', async () => {
    const tree = await singularSearch();
    useTerminal();
    answer({});

    await createUpdateGenerator(
      tree,
      options<CreateUpdateGeneratorSchema>({ featureName: 'book' })
    );

    expect(askedQuestions()).toEqual(['customizeNamingForAPI']);
    expect(contract(tree)).toContain('CreateBookRequest:');
  });

  it('when the delete resource is customized, then that search page gets the delete action', async () => {
    const tree = await bookSearch();
    useTerminal();
    answer({ customizeNamingForAPI: true, resource: 'Book' });

    await deleteGenerator(
      tree,
      options<DeleteGeneratorSchema>({ featureName: 'books' })
    );

    expect(askedQuestions()).toContain('resource');
    expect(
      tree.read(
        'src/app/books/pages/book-search/book-search.actions.ts',
        'utf8'
      )
    ).toContain('Delete book button clicked');
  });

  it('when the delete naming is kept, then the resource is taken from the feature', async () => {
    const tree = await singularSearch();
    useTerminal();
    answer({});

    await deleteGenerator(
      tree,
      options<DeleteGeneratorSchema>({ featureName: 'book' })
    );

    expect(askedQuestions()).toEqual(['customizeNamingForAPI']);
    expect(contract(tree)).toContain('delete:');
  });
});
