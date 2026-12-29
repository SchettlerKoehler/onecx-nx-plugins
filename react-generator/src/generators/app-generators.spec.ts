/** @jest-environment node */
import { readJson, Tree, updateJson, visitNotIgnoredFiles } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { posix } from 'path';
import * as ts from 'typescript';
import { parse } from 'yaml';

import reactGenerator from './react/generator';
import featureGenerator from './feature/generator';
import searchGenerator from './search/generator';
import detailsGenerator from './detail/generator';
import pageGenerator from './page/generator';
import { ReactGeneratorSchema } from './react/schema';
import { DetailsGeneratorSchema } from './detail/schema';

jest.mock('enquirer', () => ({
  prompt: jest.fn().mockRejectedValue(new Error('prompted the user')),
}));

jest.setTimeout(300_000);

const OPENAPI = 'src/assets/api/openapi-bff.yaml';
const ROUTER = 'src/router.tsx';
const argv = process.argv;

beforeEach(() => {
  process.argv = ['node', 'nx', '--non-interactive'];
});
afterAll(() => {
  process.argv = argv;
});

async function createApp(
  options: Partial<ReactGeneratorSchema> = {}
): Promise<Tree> {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await reactGenerator(tree, { name: 'shop', ...options });
  return tree;
}

const feature = (tree: Tree, name = 'book') =>
  featureGenerator(tree, { name } as never);
const search = (tree: Tree, options: object = {}) =>
  searchGenerator(tree, { featureName: 'book', ...options } as never);
const details = (tree: Tree, options: Partial<DetailsGeneratorSchema> = {}) =>
  detailsGenerator(tree, { featureName: 'book', ...options } as never);
const page = (tree: Tree, options: object = {}) =>
  pageGenerator(tree, {
    featureName: 'book',
    pageName: 'Summary',
    pageTitle: 'Summary',
    ...options,
  });

const read = (tree: Tree, path: string): string =>
  tree.read(path, 'utf8') as string;

function sourceFiles(tree: Tree): string[] {
  const files: string[] = [];
  visitNotIgnoredFiles(tree, 'src', (path) => files.push(path));
  return files.filter((path) => /\.tsx?$/.test(path));
}

/** Relative imports that point neither at a file nor at the apigen output. */
function unresolvedImports(tree: Tree): string[] {
  return sourceFiles(tree).flatMap((file) =>
    [...read(tree, file).matchAll(/from\s+['"](\.[^'"]*)['"]/g)]
      .map((match) => posix.join(posix.dirname(file), match[1]))
      .filter((target) => !target.startsWith('src/api/generated'))
      .filter(
        (target) =>
          !['', '.ts', '.tsx', '/index.ts', '/index.tsx'].some(
            (suffix) =>
              tree.exists(target + suffix) && tree.isFile(target + suffix)
          )
      )
      .map((target) => `${file} -> ${target}`)
  );
}

/** `$ref`s of the BFF contract that name no existing schema. */
function danglingRefs(tree: Tree): string[] {
  const contract = read(tree, OPENAPI);
  const schemas = Object.keys(parse(contract).components?.schemas ?? {});
  return [...contract.matchAll(/#\/components\/schemas\/(\w+)/g)]
    .map((match) => match[1])
    .filter((name) => !schemas.includes(name));
}

/** Names that the generated sources use without declaring, or import unused. */
function nameErrors(tree: Tree, file: string): string[] {
  const source = ts.createSourceFile(
    `/${posix.basename(file)}`,
    read(tree, file),
    ts.ScriptTarget.Latest,
    true
  );
  const options: ts.CompilerOptions = {
    noResolve: true,
    noUnusedLocals: true,
    jsx: ts.JsxEmit.ReactJSX,
    target: ts.ScriptTarget.ES2022,
  };
  const host = ts.createCompilerHost(options);
  const fromDisk = host.getSourceFile.bind(host);
  host.getSourceFile = (name, ...rest) =>
    name === source.fileName ? source : fromDisk(name, ...rest);
  const program = ts.createProgram([source.fileName], options, host);
  // 2304: unknown name, 6133 and 6192: unused declaration or import
  return program
    .getSemanticDiagnostics(source)
    .filter((error) => [2304, 6133, 6192].includes(error.code))
    .map(
      (error) =>
        `${file}: ${ts.flattenDiagnosticMessageText(error.messageText, ' ')}`
    );
}

const translations = (tree: Tree) => readJson(tree, 'src/i18n/sources/en.json');

describe('react-feature', () => {
  it('given another array that mentions the routes, when a feature is added, then the route joins the routes', async () => {
    const tree = await createApp();
    tree.write(
      ROUTER,
      `export const menu = [() => routes];\n${read(tree, ROUTER)}`
    );

    await feature(tree);

    expect(read(tree, ROUTER)).toContain('export const menu = [() => routes]');
    expect(read(tree, ROUTER)).toContain('path: `${href}/book`');
  });

  it('given a fresh app, when a feature is added, then its route is registered', async () => {
    const tree = await createApp();

    await feature(tree);

    expect(read(tree, ROUTER)).toContain('path: `${href}/book`');
    expect(read(tree, ROUTER)).toContain('<BookFeature />');
    expect(read(tree, ROUTER)).not.toContain('Generator Failure');
  });

  it('given a feature, when it is added again, then user code is kept', async () => {
    const tree = await createApp();
    await feature(tree);
    tree.write('src/pages/book/index.tsx', '// user code\n');

    await expect(feature(tree)).rejects.toThrow('already exists');

    expect(read(tree, 'src/pages/book/index.tsx')).toBe('// user code\n');
  });

  it('given an unreadable BFF contract, when a feature is added, then it fails', async () => {
    const tree = await createApp();
    tree.write(OPENAPI, 'paths: [unclosed');

    await expect(feature(tree)).rejects.toThrow();
  });

  it('given an app without a BFF contract, when a feature is added, then a complete one is created', async () => {
    const tree = await createApp();
    tree.delete(OPENAPI);

    await feature(tree);

    expect(tree.exists(OPENAPI)).toBe(true);
    expect(danglingRefs(tree)).toEqual([]);
  });
});

describe('react-search and react-details', () => {
  const noRoutes = 'export const AppRoutes = () => null;\n';

  it('given a router that takes no route, when details are added, then the failure is reported', async () => {
    const tree = await createApp();
    await feature(tree);
    tree.write(ROUTER, noRoutes);
    const report = jest.spyOn(console, 'error').mockImplementation();

    await details(tree);

    expect(report).toHaveBeenCalledWith(
      expect.stringContaining('Could not insert the route')
    );
    report.mockRestore();
  });

  it('given a router that takes no route, when a second search is added, then the failure is reported', async () => {
    const tree = await createApp();
    await feature(tree);
    await search(tree);
    tree.write(ROUTER, noRoutes);
    const report = jest.spyOn(console, 'error').mockImplementation();

    await search(tree, { resource: 'Author' });

    expect(report).toHaveBeenCalledWith(
      expect.stringContaining('Could not insert the route')
    );
    report.mockRestore();
  });

  it('given search and details, when generated, then every schema reference resolves', async () => {
    const tree = await createApp();
    await feature(tree);

    await search(tree);
    await details(tree, { editMode: true, allowDelete: true });

    expect(danglingRefs(tree)).toEqual([]);
  });

  it('given search and details, when generated, then every relative import resolves', async () => {
    const tree = await createApp({ stateManagement: 'zustand' });
    await feature(tree);

    await search(tree);
    await details(tree, { editMode: true, allowDelete: true });

    expect(unresolvedImports(tree)).toEqual([]);
  });

  it('given details, when generated, then the API client it uses is generated and installed', async () => {
    const tree = await createApp();
    await feature(tree);

    await details(tree, { editMode: true });

    const pkg = readJson(tree, 'package.json');
    expect(pkg.scripts.apigen).toContain('-g typescript-axios');
    expect(pkg.dependencies).toMatchObject({
      axios: expect.any(String),
      zustand: expect.any(String),
    });
  });

  it('given a search page formatted without semicolons, when details are added, then rows open the details', async () => {
    const tree = await createApp();
    await feature(tree);
    await search(tree);
    const path = 'src/pages/book/book-search/book-search.page.tsx';
    tree.write(path, read(tree, path).replace(/;$/gm, ''));

    await details(tree);

    expect(read(tree, path)).toContain('const navigate = useNavigate()');
    expect(read(tree, path)).toContain('onViewItem={handleViewItem}');
    expect(read(tree, path)).not.toContain('Generator Failure');
  });

  it('given generated tests, when inspected, then none uses the Jest API', async () => {
    const tree = await createApp();
    await feature(tree);
    await search(tree);
    await details(tree, { editMode: true, allowDelete: true });
    await page(tree);

    const jestTests = sourceFiles(tree).filter((file) =>
      /\bjest\./.test(read(tree, file))
    );

    expect(jestTests).toEqual([]);
  });

  it('given details, when generated, then the response requires the property it defines', async () => {
    const tree = await createApp();
    await feature(tree);

    await details(tree);

    const schema = parse(read(tree, OPENAPI)).components.schemas
      .GetBookResponse;
    expect(Object.keys(schema.properties)).toEqual(
      expect.arrayContaining(schema.required)
    );
  });

  it('given a kebab-case resource, when generated, then API names are valid identifiers', async () => {
    const tree = await createApp();
    await feature(tree);

    await search(tree, { resource: 'order-item' });
    await details(tree, { resource: 'order-item' });

    const operationIds = [
      ...read(tree, OPENAPI).matchAll(/operationId: (.*)/g),
    ].map((match) => match[1]);
    expect(operationIds).toEqual(['searchOrderItemItems', 'getOrderItemById']);
    expect(danglingRefs(tree)).toEqual([]);
  });

  it.each([
    ['search', search],
    ['details', details],
  ])(
    'given existing %s, when added again, then it is refused',
    async (_name, generate) => {
      const tree = await createApp();
      await feature(tree);
      await generate(tree);

      await expect(generate(tree)).rejects.toThrow('already exists');
    }
  );

  it.each([
    ['search', search],
    ['details', details],
    ['page', page],
  ])(
    'given no such feature, when %s is added, then it fails',
    async (_name, generate) => {
      const tree = await createApp();

      await expect(generate(tree)).rejects.toThrow('react-feature book');
    }
  );

  it('given boolean options as "false" strings, when details are added, then edit and delete stay off', async () => {
    const tree = await createApp();
    await feature(tree);

    await details(tree, {
      editMode: 'false' as never,
      allowDelete: 'false' as never,
    });

    const paths = parse(read(tree, OPENAPI)).paths['/books/{id}'];
    expect(Object.keys(paths)).toEqual(['get']);
  });

  it.each([
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ])(
    'given editMode=%s and allowDelete=%s, when details are added, then every name in the sources is declared and used',
    async (editMode, allowDelete) => {
      const tree = await createApp();
      await feature(tree);
      await search(tree);

      await details(tree, { editMode, allowDelete });

      const errors = sourceFiles(tree)
        .filter((file) => /book-details/i.test(file) && !/test/.test(file))
        .flatMap((file) => nameErrors(tree, file));
      expect(errors).toEqual([]);
    }
  );

  it('given details, when generated, then its translations are added', async () => {
    const tree = await createApp();
    await feature(tree);

    await details(tree);

    expect(translations(tree)).toHaveProperty('BOOK_DETAILS');
  });
});

describe('react-page', () => {
  it.each([[['--interactive=false']], [['--interactive', 'false']]])(
    'given %s and no page name, when run, then it fails instead of prompting',
    async (flags) => {
      const tree = await createApp();
      await feature(tree);
      process.argv = ['node', 'nx', ...flags];

      await expect(
        pageGenerator(tree, { featureName: 'book' } as never)
      ).rejects.toThrow('--pageName');
    }
  );

  it('given a feature with a search page, when a page is added, then no failure is reported', async () => {
    const tree = await createApp();
    await feature(tree);
    await search(tree);

    await page(tree);

    const index = read(tree, 'src/pages/book/index.tsx');
    expect(index).not.toContain('Generator Failure');
    expect(index).toContain('<BookSearchPage />');
    expect(read(tree, ROUTER)).toContain('path: `${href}/book/summary`');
  });

  it('given a feature showing a page, when search is added, then the search gets its own route', async () => {
    const tree = await createApp();
    await feature(tree);
    await page(tree);

    await search(tree);

    expect(read(tree, 'src/pages/book/index.tsx')).not.toContain(
      'Generator Failure'
    );
    expect(read(tree, ROUTER)).toContain('path: `${href}/book/book-search`');
  });

  it('given a page, when generated, then its translations are added', async () => {
    const tree = await createApp();
    await feature(tree);

    await page(tree);

    expect(translations(tree)).toHaveProperty('SUMMARY');
  });

  it('given a page, when it is added again, then it is refused', async () => {
    const tree = await createApp();
    await feature(tree);
    await page(tree);

    await expect(page(tree)).rejects.toThrow('already exists');
  });

  it('given --no-interactive and no page name, when run, then it fails instead of prompting', async () => {
    const tree = await createApp();
    await feature(tree);
    process.argv = ['node', 'nx', '--no-interactive'];

    await expect(
      pageGenerator(tree, { featureName: 'book' } as never)
    ).rejects.toThrow('--pageName');
  });
});

describe('react app', () => {
  it('given a generated app, when installed, then no override contradicts a dependency', async () => {
    const tree = await createApp({ stateManagement: 'zustand' });
    await feature(tree);
    await details(tree);

    const pkg = readJson(tree, 'package.json');
    const direct = { ...pkg.dependencies, ...pkg.devDependencies };
    const contradictions = Object.keys(pkg.overrides).filter(
      (name) => direct[name] && direct[name] !== pkg.overrides[name]
    );
    expect(contradictions).toEqual([]);
  });

  // the plugin depends on an older Nx, which would otherwise be installed too
  it('given a generated app, when installed, then every Nx package of the plugin uses the version of the app', async () => {
    const tree = await createApp();

    const { overrides, devDependencies } = readJson(tree, 'package.json');

    const nx = Object.keys(overrides).filter((name) => name.startsWith('@nx/'));
    expect(nx.sort()).toEqual(
      ['devkit', 'eslint', 'eslint-plugin', 'js', 'react', 'vite', 'web'].map(
        (name) => `@nx/${name}`
      )
    );
    expect(new Set(nx.map((name) => overrides[name]))).toEqual(
      new Set([devDependencies.nx])
    );
  });

  it('given a newer axios in the app, when a search is added, then the override follows it', async () => {
    const tree = await createApp();
    await feature(tree);
    updateJson(tree, 'package.json', (pkg) => {
      pkg.dependencies.axios = '^1.99.0';
      return pkg;
    });

    await search(tree);

    const pkg = readJson(tree, 'package.json');
    expect(pkg.overrides.axios).toBe('^1.99.0');
  });

  it.each([
    ['README.md', 'copilot'],
    ['AGENTS.md', 'copilot'],
    ['AGENTS.md', 'none'],
  ] as const)(
    'given %s for %s, when read, then it says to change the override with Nx, axios or vitest',
    async (file, aiTool) => {
      const tree = await createApp({ aiTool });

      expect(read(tree, file)).toMatch(
        /version of .*`@nx\/\*`, `axios` or `vitest`.*`overrides`/
      );
    }
  );

  // css-what 6 and domutils 3 have advisories; only these two ask for them
  it('given a generated app, when installed, then svgo and css-select get the patched CSS packages', async () => {
    const tree = await createApp();

    const { overrides } = readJson(tree, 'package.json');

    expect(overrides).toMatchObject({
      svgo: { 'css-what': '^8.1.0' },
      'css-select': { 'css-what': '^8.1.0', domutils: '^4.1.0' },
    });
  });

  it('given tailwind, when the stylesheet is read, then its imports come first', async () => {
    const tree = await createApp({ styles: 'tailwind' });

    const rules = [...read(tree, 'src/styles.css').matchAll(/^@(\w+)/gm)].map(
      (match) => match[1]
    );
    expect(rules).toEqual(['import', 'import', 'import', 'plugin']);
  });

  // npm 10 cannot resolve the app without a lockfile when vitest peers float
  it('given a generated app, when installed, then every peer gets its own vitest', async () => {
    const tree = await createApp();

    const pkg = readJson(tree, 'package.json');

    expect(pkg.overrides.vitest).toBe(pkg.devDependencies.vitest);
  });

  it('given --no-interactive, when the app is generated, then nothing is asked', async () => {
    process.argv = ['node', 'nx', '--no-interactive'];

    await expect(createApp()).resolves.toBeDefined();
  });

  it('given a generated app, when its README is read, then every npm script it names exists', async () => {
    const tree = await createApp();

    const named = [...read(tree, 'README.md').matchAll(/npm run ([\w:]+)/g)];
    const scripts = Object.keys(readJson(tree, 'package.json').scripts);
    expect(scripts).toEqual(
      expect.arrayContaining(named.map((match) => match[1]))
    );
  });

  it('given a generated app, when nx.json is read, then no default targets a replaced executor', async () => {
    const tree = await createApp();

    expect(readJson(tree, 'nx.json').targetDefaults).not.toHaveProperty(
      '@nx/vite:test'
    );
  });

  it.each(['primeflex', 'tailwind'] as const)(
    'given %s guidance, when read, then every config file it names exists',
    async (styles) => {
      const tree = await createApp({ styles, aiTool: 'copilot' });

      const guidance = ['AGENTS.md', ...tree.children('.github/instructions')]
        .map((file) =>
          file === 'AGENTS.md' ? file : `.github/instructions/${file}`
        )
        .map((file) => read(tree, file))
        .join();
      const named = [
        ...guidance.matchAll(/`([\w.-]+\.config\.[cm]?[jt]s)`/g),
      ].map((match) => match[1]);
      expect(named.filter((file) => !tree.exists(file))).toEqual([]);
    }
  );

  it.each(['copilot', 'none'] as const)(
    'given %s guidance, when read, then its completion commands can be run in the app',
    async (aiTool) => {
      const tree = await createApp({ aiTool });

      const completion =
        read(tree, 'AGENTS.md').split('## Completion')[1]?.split('\n## ')[0] ??
        '';
      const scripts = [
        ...completion.matchAll(/^\d\. `npm run ([\w:]+)`$/gm),
      ].map((match) => match[1]);
      const configs = [
        ...completion.matchAll(/`npx tsc -p (\S+) --noEmit`/g),
      ].map((match) => match[1]);

      expect(scripts).toEqual(
        expect.arrayContaining([
          'apigen',
          'lint',
          'prettier',
          'test:ci',
          'build',
        ])
      );
      const defined = Object.keys(readJson(tree, 'package.json').scripts);
      expect(scripts.filter((script) => !defined.includes(script))).toEqual([]);
      expect(configs).toEqual(['tsconfig.app.json', 'tsconfig.spec.json']);
      expect(configs.filter((file) => !tree.exists(file))).toEqual([]);
    }
  );
});
