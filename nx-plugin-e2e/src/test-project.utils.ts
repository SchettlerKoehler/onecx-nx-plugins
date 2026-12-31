import { execFileSync, execSync } from 'child_process';
import { ProjectConfiguration } from '@nx/devkit';
import { mkdirSync, mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { assertGeneratedGuardrails } from './guardrails.utils';
import { assertLockfileInstalls } from './lockfile.utils';

/**
 * The generated app's jest suite is CommonJS (jest-preset-angular's zone setup), so
 * it must not run with an inherited NODE_OPTIONS=--experimental-vm-modules: that
 * flag makes jest-resolve treat @angular/core's .mjs entry as ESM and refuse
 * require(), failing every suite with "Must use import to load ES Module". The
 * generated project neutralizes the flag via a targetDefault, but the e2e runner
 * drops it here as well so the generated app's scripts are exercised the way a
 * clean CI environment would run them.
 */
export function projectEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  delete env.NODE_OPTIONS;
  return env;
}

export function readResolvedTestProject(
  directory: string,
  name: string
): ProjectConfiguration {
  return JSON.parse(
    execFileSync('npx', ['nx', 'show', 'project', name, '--json'], {
      cwd: directory,
      encoding: 'utf8',
      env: projectEnv(),
    })
  );
}

function createWorkspace(workingDirectory: string, args: string[]) {
  execSync(
    [
      'npx --yes @onecx/create-workspace@e2e',
      ...args,
      '--nxCloud skip --no-interactive --verbose',
    ].join(' '),
    { cwd: workingDirectory, stdio: 'inherit', env: projectEnv() }
  );
}

/** Runs create-workspace in a new folder and checks the app it creates. */
function createIsolated(
  projectName: string,
  args: string[],
  files: Record<string, string> = {}
) {
  const outputDirectory = join(
    process.env.WORKING_DIR ?? tmpdir(),
    'nx-plugin-out'
  );
  mkdirSync(outputDirectory, { recursive: true });
  const workingDirectory = mkdtempSync(join(outputDirectory, 'run-'));
  // WORKING_DIR may be a relative path (e.g. "./tmp"); resolve it so the returned
  // directory is absolute. Consumers such as createRequire() reject relative paths.
  const projectDirectory = resolve(join(workingDirectory, projectName));

  for (const [file, content] of Object.entries(files)) {
    writeFileSync(join(workingDirectory, file), content);
  }
  createWorkspace(workingDirectory, args);
  console.log(`Created test project in "${projectDirectory}"`);
  assertGeneratedGuardrails(projectDirectory);
  assertLockfileInstalls(projectDirectory, projectEnv());

  return projectDirectory;
}

/**
 * Creates an isolated test workspace and returns its directory.
 * Generated files are retained for inspection.
 */
export function createTestProject(
  flavor: string,
  projectName: string,
  options: string[] = []
) {
  return createIsolated(projectName, [flavor, projectName, ...options]);
}

/** Like `createTestProject`, with the app and its pages taken from a spec file. */
export function createTestProjectFromSpec(projectName: string, spec: string) {
  return createIsolated(projectName, [projectName, '--spec=onecx.yaml'], {
    'onecx.yaml': spec,
  });
}
