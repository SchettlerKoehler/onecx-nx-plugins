import { execFileSync } from 'child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'fs';
import { basename, join } from 'path';
import {
  ALLOWED_ENTRIES,
  assertUsableFiles,
  IncompleteRollbackError,
  moveWorkspace,
} from './move-workspace';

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
  assertUsableFiles(target);

  await generateAndMove(target, name, generate);

  if (!existsSync(join(target, '.git'))) {
    execFileSync('git', ['init', '-b', 'main'], {
      cwd: target,
      stdio: 'inherit',
    });
  }
  return target;
}

async function generateAndMove(
  target: string,
  name: string,
  generate: () => Promise<unknown>
): Promise<void> {
  // Inside the target, so that moving stays on one file system.
  const temporary = mkdtempSync(join(target, 'create-workspace-tmp-'));
  let isNeeded = false;
  try {
    await generateIn(temporary, generate);
    moveWorkspace(temporary, join(temporary, name), target);
  } catch (error) {
    isNeeded = error instanceof IncompleteRollbackError;
    throw error;
  } finally {
    if (!isNeeded) remove(temporary);
  }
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

/** Only warns: an error here must not hide why the creation failed. */
function remove(temporary: string): void {
  try {
    rmSync(temporary, { recursive: true, force: true });
  } catch (error) {
    console.warn(
      `Could not delete ${temporary}, please delete it yourself: ${
        (error as Error).message
      }`
    );
  }
}
