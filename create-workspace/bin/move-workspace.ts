import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'fs';
import { join } from 'path';

/** The existing file wins over the generated one. */
const KEPT_FILES = ['.gitattributes', 'LICENSE'];
/** The existing file is combined with the generated one. */
const MERGED_FILES: Record<
  string,
  (generated: string, previous: string) => string
> = {
  '.gitignore': mergeIgnoreRules,
  'README.md': (generated, previous) => `${generated.trimEnd()}\n\n${previous}`,
};
/** What a repository may already hold before the workspace is created in it. */
export const ALLOWED_ENTRIES = [
  '.git',
  ...KEPT_FILES,
  ...Object.keys(MERGED_FILES),
].sort();

/** Moving failed and could not be undone, so the temporary folder is needed. */
export class IncompleteRollbackError extends Error {}

/**
 * Rejects allowed entries that cannot be kept or combined, such as a folder
 * named ".gitignore". A kept file may be any link, a combined one must be read.
 */
export function assertUsableFiles(target: string): void {
  const unusable = [
    ...KEPT_FILES.filter((file) => !isKeepable(join(target, file))),
    ...Object.keys(MERGED_FILES).filter(
      (file) => !isCombinable(join(target, file))
    ),
  ];
  if (unusable.length) {
    throw new Error(
      `These entries of the current folder must be files: ${unusable.join(
        ', '
      )}.`
    );
  }
}

function isKeepable(path: string): boolean {
  const entry = lstatSync(path, { throwIfNoEntry: false });
  return !entry || entry.isFile() || entry.isSymbolicLink();
}

function isCombinable(path: string): boolean {
  if (!lstatSync(path, { throwIfNoEntry: false })) return true;
  return !!statSync(path, { throwIfNoEntry: false })?.isFile();
}

/**
 * Moves the generated workspace into the target, or leaves the target as it was.
 * @param temporary folder that holds `source` and takes the replaced files
 */
export function moveWorkspace(
  temporary: string,
  source: string,
  target: string
): void {
  // Nx's cache and project graph data belong to the temporary location.
  rmSync(join(source, '.nx'), { recursive: true, force: true });
  KEPT_FILES.filter((file) =>
    lstatSync(join(target, file), { throwIfNoEntry: false })
  ).forEach((file) => rmSync(join(source, file), { force: true }));
  mergeFiles(source, target);
  moveEntries(temporary, source, target);
}

function mergeFiles(source: string, target: string): void {
  Object.entries(MERGED_FILES)
    .filter(([file]) => existsSync(join(target, file)))
    .forEach(([file, merge]) => {
      const generated = join(source, file);
      const previous = readFileSync(join(target, file), 'utf-8');
      writeFileSync(
        generated,
        existsSync(generated)
          ? merge(readFileSync(generated, 'utf-8'), previous)
          : previous
      );
    });
}

/** The generated rules first, so that the existing ones still override them. */
function mergeIgnoreRules(generated: string, previous: string): string {
  const rules = new Set(generated.split(/\r?\n/));
  const additional = previous
    .split(/\r?\n/)
    .filter((line) => !line || line.startsWith('#') || !rules.has(line));
  return `${generated.trimEnd()}\n\n${additional.join('\n').trimEnd()}\n`;
}

/**
 * The files to be replaced are set aside first and therefore brought back last,
 * over a generated file that could not be taken back.
 */
function moveEntries(temporary: string, source: string, target: string): void {
  // Workspace names cannot start with a dot, so this never collides with source.
  const previous = join(temporary, '.previous');
  mkdirSync(previous);
  const moved: [from: string, to: string][] = [];
  const move = (from: string, to: string) => {
    renameSync(from, to);
    moved.push([from, to]);
  };
  try {
    Object.keys(MERGED_FILES)
      .filter((file) => existsSync(join(target, file)))
      .forEach((file) => move(join(target, file), join(previous, file)));
    readdirSync(source).forEach((entry) =>
      move(join(source, entry), join(target, entry))
    );
  } catch (error) {
    moveBack(moved, error as Error, temporary);
    throw error;
  }
}

/** Tries every entry, so that one locked file does not strand the others. */
function moveBack(
  moved: [from: string, to: string][],
  cause: Error,
  temporary: string
): void {
  const stuck = [...moved].reverse().filter(([from, to]) => {
    try {
      renameSync(to, from);
      return false;
    } catch {
      return true;
    }
  });
  if (stuck.length) {
    throw new IncompleteRollbackError(
      `Moving the workspace failed (${cause.message}) and the folder could not be fully restored. ` +
        `Nothing was deleted: the rest of the workspace is in ${temporary}, ` +
        `previous files that could not be restored are in ${join(
          temporary,
          '.previous'
        )}.`
    );
  }
}
