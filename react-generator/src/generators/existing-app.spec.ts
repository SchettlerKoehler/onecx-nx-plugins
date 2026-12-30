/** @jest-environment node */
import { readJson, Tree, updateJson } from '@nx/devkit';
import { parse } from 'yaml';

import {
  SEARCH_PAGE,
  createShopApp,
  details,
  feature,
  page,
  read,
  search,
} from '../testing/shop-app';

const OPENAPI = 'src/assets/api/openapi-bff.yaml';
const VALUES = 'helm/values.yaml';
const argv = process.argv;

let errors: jest.SpyInstance;
beforeEach(() => {
  process.argv = ['node', 'nx', '--non-interactive'];
  errors = jest.spyOn(console, 'error').mockImplementation();
});
afterEach(() => errors.mockRestore());
afterAll(() => {
  process.argv = argv;
});

describe('an app that is not a React app', () => {
  it.each([
    ['feature', (tree: Tree) => feature(tree, 'story')],
    ['search', search],
    ['details', details],
    ['page', page],
  ])(
    'given no dependencies, when %s is added, then it is refused',
    async (_name, generate) => {
      const tree = await createShopApp();
      updateJson(tree, 'package.json', ({ name }) => ({ name }));

      await expect(generate(tree)).rejects.toThrow('only React projects');
    }
  );
});

describe('a search page the user changed', () => {
  it('given it already opens items, when details are added, then nothing is added twice', async () => {
    const tree = await createShopApp();
    await search(tree);
    const prepared = [
      "import { useNavigate } from 'react-router'",
      'const navigate = useNavigate()',
      'type BookSearchRow = object',
      'const handleViewItem = () => navigate()',
      'export const view = <Results onViewItem={handleViewItem} />',
      '',
    ].join('\n');
    tree.write(SEARCH_PAGE, prepared);

    await details(tree);

    expect(read(tree, SEARCH_PAGE)).toBe(prepared);
  });

  it('given it was rewritten, when details are added, then it asks for the change by hand', async () => {
    const tree = await createShopApp();
    await search(tree);
    tree.write(SEARCH_PAGE, 'export const BookSearchPage = () => null;\n');

    await details(tree);

    expect(read(tree, SEARCH_PAGE)).toContain(
      'Could not find expected pattern for replacement'
    );
  });

  it('given a search with its own route, when details are added, then rows open relative to the feature', async () => {
    const tree = await createShopApp();
    await page(tree);
    await search(tree);

    await details(tree);

    expect(read(tree, SEARCH_PAGE)).toContain("{ relative: 'path' }");
  });
});

describe('an app with its own files', () => {
  it('given neither a search nor a page, when details are added, then the accelerator components exist', async () => {
    const tree = await createShopApp();

    await details(tree);

    expect(tree.exists('src/components/accelerator/index.ts')).toBe(true);
  });

  it('given changed shared components, when a second search is added, then they are kept', async () => {
    const tree = await createShopApp();
    await search(tree);
    const index = 'src/components/accelerator/index.ts';
    tree.write(index, '// mine\n');

    await search(tree, { resource: 'Author' });

    expect(read(tree, index)).toBe('// mine\n');
  });

  it.each([
    ['search', search, 'BOOK_SEARCH'],
    ['details', details, 'BOOK_DETAILS'],
    ['page', page, 'SUMMARY'],
  ])(
    'given a further language, when %s is added, then that language gets the texts too',
    async (_name, generate, key) => {
      const tree = await createShopApp();
      tree.write('src/i18n/sources/fr.json', '{}');

      await generate(tree);

      expect(readJson(tree, 'src/i18n/sources/fr.json')).toHaveProperty(key);
    }
  );

  it.each([
    ['search', search, 'BOOK'],
    ['page', page, 'SUMMARY'],
  ])(
    'given helm values without permissions, when %s is added, then its permissions are added',
    async (_name, generate, key) => {
      const tree = await createShopApp();
      tree.write(VALUES, '{}\n');

      await generate(tree);

      expect(
        parse(read(tree, VALUES)).app.operator.permission.spec.permissions
      ).toHaveProperty(`${key}.VIEW`);
    }
  );

  it.each([
    ['search', search, 'BOOK'],
    ['page', page, 'SUMMARY'],
  ])(
    'given an own permission text, when %s is added, then it is kept',
    async (_name, generate, key) => {
      const tree = await createShopApp();
      tree.write(
        VALUES,
        `app: { operator: { permission: { spec: { permissions: { ${key}: { VIEW: mine } } } } } }\n`
      );

      await generate(tree);

      expect(
        parse(read(tree, VALUES)).app.operator.permission.spec.permissions[key]
          .VIEW
      ).toBe('mine');
    }
  );

  it.each([
    ['search', search],
    ['page', page],
  ])(
    'given no helm values, when %s is added, then none are created',
    async (_name, generate) => {
      const tree = await createShopApp();
      tree.delete(VALUES);

      await generate(tree);

      expect(tree.exists(VALUES)).toBe(false);
    }
  );

  it('given a minimal BFF contract, when a feature is added, then the missing sections are added', async () => {
    const tree = await createShopApp();
    tree.write(OPENAPI, 'openapi: 3.0.3\n');

    await feature(tree, 'story');

    const contract = parse(read(tree, OPENAPI));
    expect(contract.tags).toEqual([expect.objectContaining({ name: 'story' })]);
    expect(contract.components.schemas).toHaveProperty('Story');
  });

  it('given a minimal BFF contract, when a search is added, then its path is added', async () => {
    const tree = await createShopApp();
    tree.write(OPENAPI, 'openapi: 3.0.3\n');

    await search(tree);

    expect(parse(read(tree, OPENAPI)).paths).toHaveProperty('/books/search');
  });

  it('given a resource of another feature, when a feature reuses it, then its tag is not repeated', async () => {
    const tree = await createShopApp();

    await feature(tree, 'story', {
      customizeNamingForAPI: true,
      resource: 'Book',
    });

    expect(parse(read(tree, OPENAPI)).tags).toHaveLength(1);
  });

  it('given no scripts and overrides, when a search is added, then none are added', async () => {
    const tree = await createShopApp();
    updateJson(tree, 'package.json', (pkg) => ({
      ...pkg,
      scripts: undefined,
      overrides: undefined,
    }));

    await search(tree);

    const pkg = readJson(tree, 'package.json');
    expect(pkg.scripts).toBeUndefined();
    expect(pkg.overrides).toBeUndefined();
  });
});
