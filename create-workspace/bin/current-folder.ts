import { execFileSync } from 'child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'fs';
import { basename, join } from 'path';

/** What a repository may already hold before the workspace is created in it. */
const ALLOWED_ENTRIES = [
  '.git',
  '.gitattributes',
  '.gitignore',
  'LICENSE',
  'README.md',
];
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

/**
 * Reads `--directory=.` and `--directory .`.
 * @returns whether the workspace belongs into the current folder
 */
export function isCurrentFolderRequested(
  name: string,
  args: string[]
): boolean {
  const index = args.findIndex((arg) => /^--directory(=|$)/.test(arg));
  if (index < 0) return false;

  const [, ...inline] = args[index].split('=');
  const value = inline.length ? inline.join('=') : args[index + 1];
  if (value !== '.') {
    throw new Error(
      `Invalid value "${
        value ?? ''
      }" for --directory. Only "." (the current folder) is supported.`
    );
  }
  if (name !== basename(name) || /^[.-]/.test(name)) {
    throw new Error(
      `Invalid name "${name}". Please provide a name for the workspace.`
    );
  }
  return true;
}

/**
 * Creates the workspace in the current folder. create-nx-workspace always
 * creates a folder named after the workspace, so it runs in a temporary folder
 * whose content is moved up afterwards. A failure leaves the current folder as
 * it was.
 * @param name name of the workspace
 * @param generate creates the workspace below the working directory
 * @returns the current folder
 */
export async function createInCurrentFolder(
  name: string,
  generate: () => Promise<unknown>
): Promise<string> {
  const target = process.cwd();
  assertOnlyAllowedEntries(target);

  // Inside the target, so that moving stays on one file system.
  const temporary = mkdtempSync(join(target, 'create-workspace-tmp-'));
  try {
    await generateIn(temporary, generate);
    moveWorkspace(join(temporary, name), target);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }

  if (!existsSync(join(target, '.git'))) {
    execFileSync('git', ['init', '-b', 'main'], {
      cwd: target,
      stdio: 'inherit',
    });
  }
  return target;
}

function assertOnlyAllowedEntries(target: string): void {
  const others = readdirSync(target).filter(
    (entry) => !ALLOWED_ENTRIES.includes(entry)
  );
  if (others.length) {
    throw new Error(
      `The current folder is not empty. Remove these entries first: ${others.join(
        ', '
      )}. Allowed are: ${ALLOWED_ENTRIES.join(', ')}.`
    );
  }
}

async function generateIn(
  directory: string,
  generate: () => Promise<unknown>
): Promise<void> {
  const previousDirectory = process.cwd();
  const previousDaemon = process.env['NX_DAEMON'];
  // A daemon would keep watching the folder that is moved away.
  process.env['NX_DAEMON'] = 'false';
  process.chdir(directory);
  try {
    await generate();
  } finally {
    process.chdir(previousDirectory);
    restoreEnvironment('NX_DAEMON', previousDaemon);
  }
}

function restoreEnvironment(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

function moveWorkspace(source: string, target: string): void {
  // Nx's cache and project graph data belong to the temporary location.
  rmSync(join(source, '.nx'), { recursive: true, force: true });
  KEPT_FILES.filter((file) => existsSync(join(target, file))).forEach((file) =>
    rmSync(join(source, file), { force: true })
  );
  mergeFiles(source, target);
  moveEntries(source, target);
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

/** Moves all entries, or none: a failed move restores the previous content. */
function moveEntries(source: string, target: string): void {
  const previousFiles = Object.keys(MERGED_FILES)
    .filter((file) => existsSync(join(target, file)))
    .map((file) => [file, readFileSync(join(target, file))] as const);
  const moved: string[] = [];
  try {
    for (const entry of readdirSync(source)) {
      renameSync(join(source, entry), join(target, entry));
      moved.push(entry);
    }
  } catch (error) {
    moved.forEach((entry) =>
      renameSync(join(target, entry), join(source, entry))
    );
    previousFiles.forEach(([file, content]) =>
      writeFileSync(join(target, file), content)
    );
    throw error;
  }
}
