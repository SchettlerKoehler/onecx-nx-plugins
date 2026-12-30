import { GeneratorCallback, Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'fs';
import { flushChanges, FsTree } from 'nx/src/generators/tree';
import { tmpdir } from 'os';
import { dirname, join, relative } from 'path';

import createUpdateGenerator from '../create-update/generator';
import deleteGenerator from '../delete/generator';
import detailsGenerator from '../details/generator';
import featureGenerator from '../feature/generator';
import ngrxPageGenerator from '../ngrx-page/generator';
import presetGenerator from '../preset/generator';
import searchGenerator from '../search/generator';

/** Writes the files of a virtual tree into a new temporary folder. */
export function writeToDisk(tree: Tree, folders: string[]): string {
  const folder = mkdtempSync(join(tmpdir(), 'from-spec-'));
  folders.push(folder);
  for (const { path, content, type } of tree.listChanges()) {
    if (type === 'DELETE') continue;
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), content as Buffer);
  }
  return folder;
}

/** Runs one generator like a command of its own: read, change, write. */
export async function runCommand(
  folder: string,
  generator: (tree: Tree) => Promise<GeneratorCallback>
): Promise<void> {
  const tree = new FsTree(folder, false);
  await generator(tree);
  flushChanges(folder, tree.listChanges());
}

export function filesOf(folder: string): Record<string, string> {
  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
  return Object.fromEntries(
    files.map((file) => [relative(folder, file), readFileSync(file, 'utf-8')])
  );
}

export async function createApp(folders: string[]): Promise<string> {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await presetGenerator(tree, { name: 'shop', flavor: 'ngrx' });
  return writeToDisk(tree, folders);
}

/** The commands that add the features of the spec of the tests. */
type Command = [(tree: Tree, options: never) => Promise<never>, object];
const command = (generator: unknown, options: object) =>
  [generator, options] as Command;

const COMMANDS: Command[] = [
  command(featureGenerator, { name: 'order', resource: 'Order' }),
  command(searchGenerator, { featureName: 'order', resource: 'Order' }),
  command(detailsGenerator, {
    featureName: 'order',
    resource: 'Order',
    editMode: true,
    allowDelete: true,
  }),
  command(createUpdateGenerator, { featureName: 'order', resource: 'Order' }),
  command(deleteGenerator, { featureName: 'order', resource: 'Order' }),
  command(featureGenerator, { name: 'stock' }),
  command(searchGenerator, { featureName: 'stock' }),
  command(ngrxPageGenerator, {
    featureName: 'stock',
    pageName: 'Summary',
    pageTitle: 'Stock',
  }),
];

export async function runAll(folder: string): Promise<void> {
  for (const [generator, options] of COMMANDS) {
    await runCommand(folder, (tree) =>
      generator(tree, { ...options, nonInteractive: true } as never)
    );
  }
}
