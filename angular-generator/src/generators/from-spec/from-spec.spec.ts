/** @jest-environment node */
import { formatFiles, installPackagesTask } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { encodeSpec } from '@onecx/generator-utils/src/lib/spec';
import { execSync } from 'child_process';
import { rmSync, writeFileSync } from 'fs';
import { flushChanges, FsTree } from 'nx/src/generators/tree';
import { join } from 'path';
import { transpileModule } from 'typescript';

import presetGenerator from '../preset/generator';
import {
  createApp,
  filesOf,
  runAll,
  writeToDisk,
} from './from-spec.test-utils';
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
      - type: ngrx-page
        pageName: Summary
        pageTitle: Stock
      - type: search
  - name: order
    resource: Order
    pages:
      - type: delete
      - type: details
        editMode: true
        allowDelete: true
      - type: create-update
      - type: search
`;

const folders: string[] = [];
let app: string;
let commanded: string;
const install = jest.mocked(installPackagesTask);
const run = jest.mocked(execSync);
const commands = () => run.mock.calls.map(([command]) => String(command));
let printed: string;

beforeAll(async () => {
  app = await createApp(folders);
  commanded = await createApp(folders);
  await runAll(commanded);
});
afterAll(() =>
  folders.forEach((folder) => rmSync(folder, { recursive: true, force: true }))
);
beforeEach(() => {
  jest.clearAllMocks();
  printed = '';
  jest.spyOn(console, 'log').mockImplementation((text) => {
    printed += `${text}\n`;
  });
});
afterEach(() => jest.mocked(console.log).mockRestore());

/** The TypeScript files the compiler cannot even parse. */
function unparsable(files: Record<string, string>): string[] {
  return Object.entries(files)
    .filter(([path]) => path.endsWith('.ts'))
    .filter(([path, content]) => {
      const { diagnostics } = transpileModule(content, {
        fileName: path,
        reportDiagnostics: true,
        compilerOptions: { experimentalDecorators: true },
      });
      return diagnostics.length > 0;
    })
    .map(([path]) => path);
}

/** Puts the spec into the app; it is not part of what the generators write. */
function specFile(folder: string, content: string): FsTree {
  writeFileSync(join(folder, 'onecx.yaml'), `version: 1\n${content}`);
  return new FsTree(folder, false);
}

describe('from-spec in an existing app', () => {
  it('given a spec, when it runs, then the files are those of the commands run one by one, with one install and one apigen', async () => {
    const tree = specFile(app, FEATURES);

    const task = await fromSpecGenerator(tree, { file: 'onecx.yaml' });
    await task();

    expect(install).toHaveBeenCalledTimes(1);
    expect(commands().filter((c) => c === 'npm run apigen')).toHaveLength(1);
    expect(commands().filter((c) => c.startsWith('npx prettier'))).toHaveLength(
      1
    );
    expect(printed).toContain('src/app/order/order.module.ts');
    expect(printed).toMatch(/Open ACTION places:\n {2}\S+:\d+: .*ACTION/);

    flushChanges(app, tree.listChanges());
    rmSync(join(app, 'onecx.yaml'));
    expect(filesOf(app)).toEqual(filesOf(commanded));
  });

  it('given a new page for a feature the app has, then only that page is added', async () => {
    const tree = specFile(
      commanded,
      'features: [{name: stock, pages: [{type: ngrx-page, pageName: Other}]}]'
    );

    const task = await fromSpecGenerator(tree, {
      file: join(commanded, 'onecx.yaml'),
    });
    await task();

    expect(tree.exists('src/app/stock/pages/other/other.component.ts')).toBe(
      true
    );
    // a page without a contract change needs no apigen
    expect(commands()).not.toContain('npm run apigen');
    expect(install).toHaveBeenCalledTimes(1);
  });

  it('given only what the app already has, then nothing runs', async () => {
    const tree = specFile(commanded, 'features: [{name: stock}]');

    const task = await fromSpecGenerator(tree, { file: 'onecx.yaml' });
    await task();

    expect(tree.listChanges()).toEqual([]);
    expect(commands()).toEqual([]);
    expect(printed).toContain('Nothing to add');
  });

  it('given a second details page for a feature of the app, then it is refused', async () => {
    const tree = specFile(
      commanded,
      'features: [{name: order, pages: [{type: details, resource: Item}]}]'
    );

    await expect(
      fromSpecGenerator(tree, { file: 'onecx.yaml' })
    ).rejects.toThrow('can use "details" only once');
  });

  it('given a mistake, then nothing is written', async () => {
    const tree = specFile(
      commanded,
      'features: [{name: fine}, {name: order, pages: [{type: search}]}]'
    );

    await expect(
      fromSpecGenerator(tree, { file: 'onecx.yaml' })
    ).rejects.toThrow('the page already exists');
    expect(tree.listChanges()).toEqual([]);
  });
});

describe('the preset with a spec', () => {
  const spec = `version: 1\napp: {flavor: ngrx, directory: ., ci: github}\n${FEATURES}`;
  const options = { name: 'shop', flavor: 'ngrx' };

  it('given app options and features, then the app has the files of the commands, installed and generated once', async () => {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    const task = await presetGenerator(tree, {
      ...options,
      specContent: encodeSpec(spec),
    });
    const plain = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    await presetGenerator(plain, { ...options, ci: 'github' });
    const one = writeToDisk(plain, folders);
    await runAll(one);
    run.mockClear();

    await task();

    expect(commands().filter((c) => c === 'npm run apigen')).toHaveLength(1);
    expect(printed).toContain('Created files:');
    expect(tree.exists('.github/workflows')).toBe(true);
    expect(filesOf(writeToDisk(tree, folders))).toEqual(filesOf(one));
  });

  // the preset writes the pages before the app was ever formatted: a new
  // workspace has no formatter yet
  it.each(['angular', 'ngrx', 'standalone-ngrx'])(
    'given a %s app, then every file it writes can be parsed',
    async (flavor) => {
      const format = jest.mocked(formatFiles);
      const real = format.getMockImplementation();
      format.mockImplementation(async () => undefined);
      const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });

      await presetGenerator(tree, {
        ...options,
        flavor,
        specContent: encodeSpec(
          `version: 1\napp: {flavor: ${flavor}}\n${FEATURES}`
        ),
      });

      format.mockImplementation(real);
      expect(unparsable(filesOf(writeToDisk(tree, folders)))).toEqual([]);
    }
  );

  it('given a feature the app cannot take, then the preset fails', async () => {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });

    await expect(
      presetGenerator(tree, {
        ...options,
        specContent: encodeSpec(
          'version: 1\napp: {flavor: ngrx}\nfeatures: [{name: shared}]'
        ),
      })
    ).rejects.toThrow('reserved');
  });
});
