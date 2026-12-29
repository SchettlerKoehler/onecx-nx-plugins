#!/usr/bin/env node

import { createWorkspace } from 'create-nx-workspace';
import { createWorkspace as createReactWorkspace } from 'create-nx-workspace-react';
import { readFileSync, existsSync } from 'fs';
import { execFileSync } from 'child_process';
import { resolve } from 'path';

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

export async function main(args = process.argv.slice(2)) {
  const flavor = args[0];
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
  const name = args[1];
  if (!name) {
    throw new Error('Please provide a name for the workspace.');
  }

  const plugin = resolvePlugin(flavor);
  const presetOptions = parsePresetOptions(args.slice(2));

  console.log(`Creating the workspace ${name} with the ${flavor} preset`);

  // This assumes the preset package and "create-workspace" are at the same version
  // eslint-disable-next-line @typescript-eslint/no-var-requires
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
  } as const;
  const preset = `${plugin}@${presetVersion}`;
  const { directory } = await (flavor === 'react'
    ? createReactWorkspace(preset, workspaceOptions)
    : createWorkspace(preset, workspaceOptions));

  // create-nx-workspace skips "git init" when the target directory is already
  // inside a git repository (it walks up the tree and finds the parent's .git).
  // That happens when the CLI runs from within an existing repo — e.g. an e2e
  // test generating projects under ./tmp of this repository. Without its own
  // .git the workspace cannot host Husky's hooks ("git can't be found"), so
  // initialize a repository for the workspace itself when one is missing.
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
    execFileSync('git', ['init', '-b', 'main'], { cwd: directory, stdio: 'inherit' });
  }

  // Nx initializes Git after installing dependencies, when Husky's prepare first ran.
  execFileSync('npm', ['run', 'prepare'], { cwd: directory, stdio: 'inherit' });

  console.log(
    `Successfully created the workspace ${name} with the ${flavor} preset`
  );
}

if (require.main === module)
  main().catch((e) => {
    console.error(e.message);

    const logFileMatch = (e.message as string).match(/Log file:\s*(\S+)/);
    if (logFileMatch) {
      const logPath = logFileMatch[1];
      if (existsSync(logPath)) {
        console.error('\n── Error details ─────────────────────────────');
        console.error(readFileSync(logPath, 'utf-8'));
        console.error('──────────────────────────────────────────────');
      }
    }

    process.exit(1);
  });
