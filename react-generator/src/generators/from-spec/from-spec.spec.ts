/** @jest-environment node */
import { formatFiles, installPackagesTask, Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { encodeSpec } from '@onecx/generator-utils/src/lib/spec';
import { execSync } from 'child_process';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'fs';
import { flushChanges, FsTree } from 'nx/src/generators/tree';
import { tmpdir } from 'os';
import { dirname, join, relative } from 'path';
import { transpileModule } from 'typescript';

import detailsGenerator from '../detail/generator';
import featureGenerator from '../feature/generator';
import pageGenerator from '../page/generator';
import presetGenerator from '../preset/generator';
import searchGenerator from '../search/generator';
import fromSpecGenerator from './generator';

jest.mock('child_process', () => ({
  ...jest.requireActual('child_process'),
  execSync: jest.fn(),
}));
jest.mock('@nx/devkit', () => ({
  ...jest.requireActual('@nx/devkit'),
  installPackagesTask: jest.fn(),
  formatFiles: jest.fn(jest.requireActual('@nx/devkit').formatFiles),
}));

jest.setTimeout(600_000);

// deliberately not in the order in which the pages are written
const FEATURES = `
features:
  - name: stock
    pages:
      - type: page
        pageName: Summary
        pageTitle: Stock
      - type: search
  - name: order
    resource: Order
    pages:
      - type: details
        editMode: true
        allowDelete: true
      - type: search
`;

type Generator = (tree: Tree, options: never) => Promise<unknown>;

const COMMANDS: [Generator, object][] = [
  [featureGenerator as Generator, { name: 'order', resource: 'Order' }],
  [searchGenerator as Generator, { featureName: 'order', resource: 'Order' }],
  [
    detailsGenerator as Generator,
    {
      featureName: 'order',
      resource: 'Order',
      editMode: true,
      allowDelete: true,
    },
  ],
  [featureGenerator as Generator, { name: 'stock' }],
  [searchGenerator as Generator, { featureName: 'stock' }],
  [
    pageGenerator as Generator,
    { featureName: 'stock', pageName: 'Summary', pageTitle: 'Stock' },
  ],
];

const folders: string[] = [];

function writeToDisk(tree: Tree): string {
  const folder = mkdtempSync(join(tmpdir(), 'from-spec-'));
  folders.push(folder);
  for (const { path, content, type } of tree.listChanges()) {
    if (type === 'DELETE') continue;
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), content as Buffer);
  }
  return folder;
}

/** Each generator reads, changes and writes, like a command of its own. */
async function runAll(folder: string): Promise<void> {
  for (const [generator, options] of COMMANDS) {
    const tree = new FsTree(folder, false);
    await generator(tree, { ...options, nonInteractive: true } as never);
    flushChanges(folder, tree.listChanges());
  }
}

function filesOf(folder: string): Record<string, string> {
  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
  return Object.fromEntries(
    files.map((file) => [relative(folder, file), readFileSync(file, 'utf-8')])
  );
}

async function createApp(): Promise<string> {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await presetGenerator(tree, {
    name: 'shop',
    flavor: 'react',
    nonInteractive: true,
  } as never);
  return writeToDisk(tree);
}

/** Puts the spec into the app; it is not part of what the generators write. */
function specFile(folder: string, content: string): FsTree {
  writeFileSync(join(folder, 'onecx.yaml'), `version: 1\n${content}`);
  return new FsTree(folder, false);
}

let app: string;
let commanded: string;
let printed: string;
const argv = process.argv;
const install = jest.mocked(installPackagesTask);
const run = jest.mocked(execSync);
const commands = () => run.mock.calls.map(([command]) => String(command));

beforeAll(async () => {
  // what Nx gets for `from-spec --file=...`: nothing that forbids prompts
  process.argv = ['node', 'nx'];
  app = await createApp();
  commanded = await createApp();
  await runAll(commanded);
});
afterAll(() => {
  process.argv = argv;
  folders.forEach((folder) => rmSync(folder, { recursive: true, force: true }));
});
beforeEach(() => {
  jest.clearAllMocks();
  printed = '';
  jest.spyOn(console, 'log').mockImplementation((text) => {
    printed += `${text}\n`;
  });
});
afterEach(() => jest.mocked(console.log).mockRestore());

describe('from-spec in an existing app', () => {
  it('given a spec, when it runs, then the files are those of the commands run one by one, with one install and one apigen', async () => {
    const tree = specFile(app, FEATURES);

    const task = await fromSpecGenerator(tree, { file: 'onecx.yaml' });
    await task();

    expect(install).toHaveBeenCalledTimes(1);
    expect(commands().filter((c) => c === 'npm run apigen')).toHaveLength(1);
    expect(commands().filter((c) => c.includes('prettier'))).toHaveLength(1);
    expect(printed).toContain('src/pages/order/index.tsx');
    flushChanges(app, tree.listChanges());
    rmSync(join(app, 'onecx.yaml'));
    expect(filesOf(app)).toEqual(filesOf(commanded));
  });

  it('given only what the app already has, then nothing runs', async () => {
    const tree = specFile(commanded, 'features: [{name: stock}]');

    const task = await fromSpecGenerator(tree, { file: 'onecx.yaml' });
    await task();

    expect(tree.listChanges()).toEqual([]);
    expect(commands()).toEqual([]);
    expect(printed).toContain('Nothing to add');
  });

  it('given a feature with only a details page, then a search page is added', async () => {
    const folder = await createApp();
    for (const [generator, options] of [COMMANDS[0], COMMANDS[2]]) {
      const tree = new FsTree(folder, false);
      await generator(tree, { ...options, nonInteractive: true } as never);
      flushChanges(folder, tree.listChanges());
    }
    const tree = specFile(
      folder,
      'features: [{name: order, resource: Order, pages: [{type: search}]}]'
    );

    await fromSpecGenerator(tree, { file: 'onecx.yaml' });

    expect(
      tree.exists('src/pages/order/order-search/order-search.page.tsx')
    ).toBe(true);
  });

  it('given a mistake, then nothing is written', async () => {
    const tree = specFile(
      commanded,
      'features: [{name: fine}, {name: order, pages: [{type: details, resource: Item}]}]'
    );

    await expect(
      fromSpecGenerator(tree, { file: 'onecx.yaml' })
    ).rejects.toThrow('only one details page');
    expect(tree.listChanges()).toEqual([]);
  });
});

/** The TypeScript files the compiler cannot even parse. */
function unparsable(files: Record<string, string>): string[] {
  return Object.entries(files)
    .filter(([path]) => /\.tsx?$/.test(path))
    .filter(([path, content]) => {
      const { diagnostics } = transpileModule(content, {
        fileName: path,
        reportDiagnostics: true,
        compilerOptions: { jsx: 4 /* react-jsx */ },
      });
      return diagnostics.length > 0;
    })
    .map(([path]) => path);
}

describe('the preset with a spec', () => {
  it('given app options and features, then the app has the files of the commands, installed and generated once', async () => {
    const options = { name: 'shop', flavor: 'react' };
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    const task = await presetGenerator(tree, {
      ...options,
      specContent: encodeSpec(
        `version: 1\napp: {flavor: react, styles: tailwind, ci: github}\n${FEATURES}`
      ),
    });
    const plain = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    await presetGenerator(plain, {
      ...options,
      ci: 'github',
      styles: 'tailwind',
      nonInteractive: true,
    } as never);
    const one = writeToDisk(plain);
    await runAll(one);
    run.mockClear();

    await task();

    expect(
      commands().filter((c) => c.startsWith('npm run apigen'))
    ).toHaveLength(1);
    expect(
      commands().filter((c) => c.includes('organize-imports'))
    ).toHaveLength(1);
    expect(printed).toContain('Created files:');
    expect(filesOf(writeToDisk(tree))).toEqual(filesOf(one));
  });

  // a new workspace has no formatter yet when the preset writes the pages
  it('given an app that is not formatted yet, then every file it writes can be parsed', async () => {
    const format = jest.mocked(formatFiles);
    const real = format.getMockImplementation();
    format.mockImplementation(async () => undefined);
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });

    await presetGenerator(tree, {
      name: 'shop',
      flavor: 'react',
      specContent: encodeSpec(`version: 1\napp: {flavor: react}\n${FEATURES}`),
    });

    format.mockImplementation(real);
    expect(unparsable(filesOf(writeToDisk(tree)))).toEqual([]);
  });
});
