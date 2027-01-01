import { execFileSync } from 'child_process';
import { rmSync } from 'fs';
import { join } from 'path';
import { createTestProject, projectEnv } from '../src/test-project.utils';
import { MUTATION_APPS } from './mutation-apps';

const appName = process.env.MUTATION_APP ?? '';
const app = MUTATION_APPS[appName];

describe(`mutation gate of the generated app ${appName}`, () => {
  let directory: string;
  const run = (command: string, args: string[]) =>
    execFileSync(command, args, {
      cwd: directory,
      stdio: 'inherit',
      env: projectEnv(),
    });

  // a first commit without files, so that the gate judges every generated source
  const commitAll = () => {
    const commit = [
      '-c',
      'user.name=ci',
      '-c',
      'user.email=ci@example.invalid',
      'commit',
      '--quiet',
      '--no-verify',
      '--allow-empty',
      '-m',
    ];
    rmSync(join(directory, '.git'), { recursive: true, force: true });
    run('git', ['init', '--quiet', '-b', 'main']);
    run('git', [...commit, 'empty']);
    run('git', ['add', '--all']);
    run('git', [...commit, 'generated app']);
  };

  beforeAll(() => {
    if (!app) {
      throw new Error(
        `Set MUTATION_APP to one of: ${Object.keys(MUTATION_APPS).join(', ')}`
      );
    }
    directory = createTestProject(app.flavor, 'mutation-project', app.options);
    app.generators.forEach((generator) =>
      run('npx', ['nx', 'generate', ...generator, '--non-interactive'])
    );
    commitAll();
  });

  it('given the generated app, when tested for CI, then the coverage thresholds are met', () => {
    run('npm', ['run', 'test:ci']);
  });

  it('given the generated app, when every source is new, then the mutation gate passes', () => {
    run('node', ['tools/mutation.cjs', 'gate', 'HEAD~1']);
  });
});
