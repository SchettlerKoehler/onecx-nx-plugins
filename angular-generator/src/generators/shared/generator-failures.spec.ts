/** @jest-environment node */
import { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { readFileSync } from 'fs';
import { join } from 'path';
import createUpdateGenerator from '../create-update/generator';
import deleteGenerator from '../delete/generator';
import detailsGenerator from '../details/generator';
import featureGenerator from '../feature/generator';
import componentGenerator from '../ngrx-page/generator';
import presetGenerator from '../preset/generator';
import searchGenerator from '../search/generator';
import { GeneratorProcessor } from './generator.utils';
import {
  brokenImports,
  entitySchema,
  featureOptions,
  filesWithGeneratorFailure,
  searchOptions,
  snapshot,
} from './generator-failures.test-utils';

jest.setTimeout(300_000);

const interactive = process.env['NX_INTERACTIVE'];
beforeAll(() => {
  process.env['NX_INTERACTIVE'] = 'false';
});
afterAll(() => {
  process.env['NX_INTERACTIVE'] = interactive;
});

async function app(flavor = 'ngrx'): Promise<Tree> {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await presetGenerator(tree, { name: 'example', flavor });
  await featureGenerator(tree, featureOptions('books'));
  return tree;
}

const detailsOptions = {
  ...searchOptions('books', 'Book'),
  editMode: true,
  allowDelete: true,
};

describe('given a generated feature with a search page', () => {
  let tree: Tree;
  beforeEach(async () => {
    tree = await app();
    await searchGenerator(tree, searchOptions('books', 'Book'));
  });

  it('when the feature is generated again, then it fails and changes nothing', async () => {
    const before = snapshot(tree);

    await expect(
      featureGenerator(tree, featureOptions('books'))
    ).rejects.toThrow(/already exists/);

    expect(snapshot(tree)).toEqual(before);
  });

  it('when the search is generated again, then it fails and changes nothing', async () => {
    const before = snapshot(tree);

    await expect(
      searchGenerator(tree, searchOptions('books', 'Book'))
    ).rejects.toThrow(/already exists/);

    expect(snapshot(tree)).toEqual(before);
  });

  it('when a second search is added to the feature, then it fails and changes nothing', async () => {
    const before = snapshot(tree);

    await expect(
      searchGenerator(tree, searchOptions('books', 'Author'))
    ).rejects.toThrow(/already has a search page/);

    expect(snapshot(tree)).toEqual(before);
  });

  it('when a second feature gets a search, then both searches are synced to local storage', async () => {
    await featureGenerator(tree, featureOptions('authors'));

    await searchGenerator(tree, searchOptions('authors', 'Author'));

    const reducers = tree.read('src/app/app.reducers.ts', 'utf8');
    expect(reducers).toMatch(/books:\s*\[\s*\{\s*search:/);
    expect(reducers).toMatch(/authors:\s*\[\s*\{\s*search:/);
    expect(filesWithGeneratorFailure(tree)).toEqual([]);
  });
});

it('given details before search, when both are generated, then every step applies', async () => {
  const tree = await app();
  await detailsGenerator(tree, detailsOptions);

  await searchGenerator(tree, searchOptions('books', 'Book'));

  const state = tree.read('src/app/books/books.state.ts', 'utf8');
  expect(state).toContain('search: BookSearchState');
  expect(state).toContain('details: BookDetailsState');
  expect(filesWithGeneratorFailure(tree)).toEqual([]);
});

it('given details before search, when the contract is written, then the entity only requires its id', async () => {
  const tree = await app();

  await detailsGenerator(tree, detailsOptions);

  // The generated specs build entities from an id alone.
  expect(entitySchema(tree, 'Book')).toHaveProperty('required', ['id']);
});

it.each(['angular', 'ngrx', 'standalone-ngrx'])(
  'given the %s flavor, when all pages are generated, then every step applies and imports resolve',
  async (flavor) => {
    const tree = await app(flavor);
    await searchGenerator(tree, searchOptions('books', 'Book'));
    await detailsGenerator(tree, detailsOptions);
    await createUpdateGenerator(tree, searchOptions('books', 'Book'));
    await deleteGenerator(tree, searchOptions('books', 'Book'));

    expect(filesWithGeneratorFailure(tree)).toEqual([]);
    expect(brokenImports(tree)).toEqual([]);
  }
);

it('given a standalone app, when a search is generated without a flag, then the dialog service is provided', async () => {
  const tree = await app('standalone-ngrx');

  await searchGenerator(tree, searchOptions('books', 'Book'));

  expect(tree.read('src/app/app.module.ts', 'utf8')).toContain(
    'providePortalDialogService()'
  );
});

it('given a standalone app, when row actions are added, then each has a permission', async () => {
  const tree = await app('standalone-ngrx');

  await searchGenerator(tree, searchOptions('books', 'Book'));
  await detailsGenerator(tree, detailsOptions);
  await createUpdateGenerator(tree, searchOptions('books', 'Book'));
  await deleteGenerator(tree, searchOptions('books', 'Book'));

  // The result list hides a row action that has no permission.
  const html = tree.read(
    'src/app/books/pages/book-search/book-search.component.html',
    'utf8'
  );
  expect(html).toContain('viewPermission="BOOK#VIEW"');
  expect(html).toContain('editPermission="BOOK#EDIT"');
  expect(html).toContain('deletePermission="BOOK#DELETE"');
});

it('given a resource in kebab case, when pages are generated, then code uses its class name', async () => {
  const tree = await app();
  const options = searchOptions('books', 'line-item');

  await searchGenerator(tree, options);
  await detailsGenerator(tree, {
    ...options,
    editMode: true,
    allowDelete: true,
  });
  await createUpdateGenerator(tree, options);
  await deleteGenerator(tree, options);

  const contract = tree.read('src/assets/api/openapi-bff.yaml', 'utf8');
  expect(contract).toContain('createLineItem');
  expect(contract).not.toContain('schemas/line-item');
  const effects = tree.read(
    'src/app/books/pages/line-item-search/line-item-search.effects.ts',
    'utf8'
  );
  expect(effects).not.toMatch(/[{<:]\s*line-item\b/);
});

it('given custom request names, when a search is generated, then they are kept', async () => {
  const tree = await app();

  await searchGenerator(tree, {
    ...searchOptions('books', 'Book'),
    searchRequestName: 'FindBooksRequest',
  });

  expect(tree.read('src/assets/api/openapi-bff.yaml', 'utf8')).toContain(
    'FindBooksRequest'
  );
});

it.each([
  ['details', 'editMode'],
  ['details', 'allowDelete'],
  ['search', 'customizeNamingForAPI'],
  ['search', 'standalone'],
  ['ngrx', 'skipInitAngular'],
])(
  'given the %s schema, when Nx reads "--%s=false", then the type makes it a boolean',
  (generator, option) => {
    const schema = readFileSync(
      join(__dirname, '..', generator, 'schema.json'),
      'utf8'
    );

    expect(JSON.parse(schema).properties[option].type).toBe('boolean');
  }
);

it('given a value from the caller, when the parameter has a computed default, then the value wins', async () => {
  const tree = await app();

  await searchGenerator(tree, {
    ...searchOptions('books', 'Book'),
    searchResponseName: 'FoundBooks',
  });

  expect(tree.read('src/assets/api/openapi-bff.yaml', 'utf8')).toContain(
    'FoundBooks'
  );
});

it('given no page name, when a page is generated without prompts, then it fails', async () => {
  const tree = await app();

  await expect(
    componentGenerator(tree, { featureName: 'books' } as never)
  ).rejects.toThrow(/--pageName/);
});

it.each([
  ['search', searchGenerator],
  ['details', detailsGenerator],
  ['create-update', createUpdateGenerator],
  ['delete', deleteGenerator],
])(
  'given a missing feature, when %s runs, then it fails',
  async (_name, generator) => {
    const tree = await app();

    await expect(
      generator(tree, searchOptions('nope', 'Nope') as never)
    ).rejects.toThrow(/feature first/);
  }
);

it.each([
  ['create-update', createUpdateGenerator],
  ['delete', deleteGenerator],
])(
  'given no search page, when %s runs, then it fails and changes nothing',
  async (_name, generator) => {
    const tree = await app();
    const before = snapshot(tree);

    await expect(
      generator(tree, searchOptions('books', 'Book') as never)
    ).rejects.toThrow(/search first/);

    expect(snapshot(tree)).toEqual(before);
  }
);

it('given a step that fails unexpectedly, when the steps run, then the error reaches the caller', async () => {
  const step = {
    getTitle: () => 'broken',
    process: () => {
      throw new TypeError('boom');
    },
  };

  const processor = new GeneratorProcessor<object>();
  processor.addStep(step);

  const run = processor.run(createTreeWithEmptyWorkspace(), {});

  await expect(run).rejects.toThrow('boom');
});
