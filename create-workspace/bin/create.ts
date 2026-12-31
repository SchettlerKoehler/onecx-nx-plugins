import {
  encodeSpec,
  parseSpec,
  readSpecFile,
  SpecApp,
} from '@onecx/generator-utils/src/lib/spec';
import { createWorkspace } from 'create-nx-workspace';
import { execFileSync } from 'child_process';
import { resolve } from 'path';
import {
  createInCurrentFolder,
  isCurrentFolderRequested,
} from './current-folder';

const SUPPORTED_FLAVORS = ['angular', 'react', 'ngrx', 'standalone-ngrx'];

const PLUGIN_MAP: Record<string, string> = {
  react: '@onecx/react-generator',
};

function resolvePlugin(flavor: string): string {
  return PLUGIN_MAP[flavor] ?? '@onecx/angular-generator';
}

const FORWARDED_OPTIONS = [
  'appPrefix',
  'styles',
  'aiTool',
  'stateManagement',
  'ci',
];

/** The values of `CI_PROVIDERS` in generator-utils, which this package does not depend on. */
const CI_VALUES = ['none', 'github', 'gitlab'];

/** Checked here because the preset only runs after the workspace is written. */
function assertCiValue(value = 'none'): void {
  if (!CI_VALUES.includes(value)) {
    throw new Error(
      `Invalid value "${value}" for --ci. Use one of: ${CI_VALUES.join(', ')}.`
    );
  }
}

/** Reads `--name=value` and `--name value` for the options of the preset. */
function parsePresetOptions(args: string[]): Record<string, string> {
  const options: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    const [flag, ...inline] = args[i].split('=');
    const name = FORWARDED_OPTIONS.find((option) => flag === `--${option}`);
    if (!name) continue;

    const value = inline.length ? inline.join('=') : args[++i];
    if (value === undefined || value.startsWith('--')) {
      throw new Error(
        name === 'appPrefix'
          ? 'Please provide a value for --appPrefix (use --appPrefix="" for no prefix).'
          : `Please provide a value for --${name}.`
      );
    }
    options[name] = value;
  }
  assertCiValue(options['ci']);
  return options;
}

/** Reads `--spec=file` and `--spec file`. */
function specArgument(args: string[]): string | undefined {
  const index = args.findIndex((arg) => /^--spec(=|$)/.test(arg));
  if (index < 0) return undefined;

  const [, ...inline] = args[index].split('=');
  const value = inline.length ? inline.join('=') : args[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error('Please provide a file for --spec.');
  }
  return value;
}

function assertName(name: string | undefined): asserts name is string {
  if (!name || name.startsWith('--')) {
    throw new Error('Please provide a name for the workspace.');
  }
}

/** With a spec the name is the only argument besides the general options. */
function assertSpecUsage(args: string[]): string {
  const [name, second] = args;
  assertName(name);
  if (second && !second.startsWith('--')) {
    throw new Error(
      'With --spec, give only the name: the flavor comes from app.flavor.'
    );
  }
  const option = FORWARDED_OPTIONS.find((key) =>
    args.some((arg) => arg.split('=')[0] === `--${key}`)
  );
  if (option) {
    throw new Error(`--${option} belongs into the app section of the spec.`);
  }
  return name;
}

/** The whole file is checked here, before any folder is created. */
function readSpecArguments(args: string[], specPath: string) {
  const name = assertSpecUsage(args);
  const specFile = resolve(specPath);
  const content = readSpecFile(specFile);
  const app = parseSpec(content, specPath, { mode: 'new-app' }).app as SpecApp;
  return {
    flavor: app.flavor,
    name,
    presetOptions: { specContent: encodeSpec(content) },
    inCurrentFolder: isCurrentFolderRequested(
      name,
      app.directory ? [...args, `--directory=${app.directory}`] : args
    ),
    specFile,
  };
}

function readArguments(args: string[]) {
  const specPath = specArgument(args);
  if (specPath !== undefined) return readSpecArguments(args, specPath);

  const [flavor, name] = args;
  if (!flavor) {
    throw new Error('Please provide a flavor for the workspace.');
  }
  if (!SUPPORTED_FLAVORS.includes(flavor)) {
    throw new Error(
      `Unknown flavor "${flavor}". Supported flavors: ${SUPPORTED_FLAVORS.join(
        ', '
      )}`
    );
  }
  if (!name) {
    throw new Error('Please provide a name for the workspace.');
  }
  return {
    flavor,
    name,
    presetOptions: parsePresetOptions(args.slice(2)),
    inCurrentFolder: isCurrentFolderRequested(name, args.slice(2)),
    specFile: undefined,
  };
}

/** Runs the preset of the flavor and returns the workspace directory. */
async function runPreset(
  request: ReturnType<typeof readArguments>
): Promise<string> {
  const { flavor, name, presetOptions, inCurrentFolder, specFile } = request;
  // This assumes the preset package and "create-workspace" are at the same version
  const presetVersion = require('../package.json').version;

  const workspaceOptions = {
    flavor,
    name,
    ...presetOptions,
    nxCloud: 'skip',
    packageManager: 'npm',
    formatter: 'prettier',
    interactive: false,
    'non-interactive': true,
    verbose: true,
    // The current folder keeps its repository or gets one after the move.
    ...(inCurrentFolder ? { skipGit: true } : {}),
  } as const;
  const preset = `${resolvePlugin(flavor)}@${presetVersion}`;
  // The preset already runs "npm run format". This skips the second pass of
  // create-nx-workspace ("nx format --all") over the same files.
  process.env['NX_SKIP_FORMAT'] = 'true';
  const generate = () => createWorkspace(preset, workspaceOptions);

  if (inCurrentFolder) {
    return createInCurrentFolder(name, generate, specFile);
  }
  return (await generate()).directory;
}

/**
 * create-nx-workspace skips "git init" when the target directory is already
 * inside a git repository (it walks up the tree and finds the parent's .git).
 * That happens when the CLI runs from within an existing repo, for example an
 * e2e test generating projects under ./tmp of this repository. Without its own
 * .git the workspace cannot host Husky's hooks ("git can't be found"), so a
 * repository is initialised for the workspace itself when one is missing.
 */
function ensureOwnRepository(directory: string): void {
  let workspaceRepoRoot: string | undefined;
  try {
    workspaceRepoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: directory,
      encoding: 'utf-8',
    }).trim();
  } catch {
    // Not inside any git repository — nothing to fix up.
  }
  if (workspaceRepoRoot && resolve(workspaceRepoRoot) !== resolve(directory)) {
    execFileSync('git', ['init', '-b', 'main'], {
      cwd: directory,
      stdio: 'inherit',
    });
  }
}

export async function main(args = process.argv.slice(2)) {
  const request = readArguments(args);
  const { flavor, name } = request;

  console.log(`Creating the workspace ${name} with the ${flavor} preset`);
  const directory = await runPreset(request);
  ensureOwnRepository(directory);

  // Nx initializes Git after installing dependencies, when Husky's prepare first ran.
  execFileSync('npm', ['run', 'prepare'], { cwd: directory, stdio: 'inherit' });

  console.log(
    `Successfully created the workspace ${name} with the ${flavor} preset`
  );
}
