import type { Tree } from '@nx/devkit';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

/** A place the generators leave for the developer, such as `ACTION S3:`. */
const ACTION = /\bACTION( [A-Z]+\d*)?:/;

/** Reads the file as the finishing steps left it on disk. */
function contentOf(tree: Tree, path: string): string {
  const onDisk = join(tree.root, path);
  return existsSync(onDisk)
    ? readFileSync(onDisk, 'utf-8')
    : (tree.read(path, 'utf-8') as string);
}

/** Files the finishing steps renamed or removed are not listed. */
function isKept(tree: Tree, path: string): boolean {
  return !existsSync(tree.root) || existsSync(join(tree.root, path));
}

function actionsIn(tree: Tree, path: string): string[] {
  return contentOf(tree, path)
    .split('\n')
    .flatMap((line, index) =>
      ACTION.test(line) ? [`  ${path}:${index + 1}: ${line.trim()}`] : []
    );
}

/** Prints what a generator created and what is left to do by hand. */
export function printGenerationReport(tree: Tree): void {
  const changes = tree
    .listChanges()
    .filter(({ type, path }) => type !== 'DELETE' && isKept(tree, path))
    .sort((a, b) => a.path.localeCompare(b.path, 'en'));
  const created = changes.filter(({ type }) => type === 'CREATE');
  console.log(
    ['', 'Created files:', ...created.map(({ path }) => `  ${path}`)].join('\n')
  );
  const actions = changes.flatMap(({ path }) => actionsIn(tree, path));
  console.log(['', 'Open ACTION places:', ...actions].join('\n'));
}
