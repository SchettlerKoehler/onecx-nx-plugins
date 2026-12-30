import { execFileSync, spawnSync } from 'child_process';
import { existsSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';
import { createTestProject, projectEnv } from './test-project.utils';

const GENERATORS = [
  ['react-feature', 'book'],
  ['react-search', 'book'],
  ['react-details', 'book', '--editMode=true', '--allowDelete=true'],
  ['react-page', 'book', '--pageName=Summary', '--pageTitle=Summary'],
];

describe('react application coverage', () => {
  let directory: string;
  const run = (command: string, args: string[]) =>
    execFileSync(command, args, {
      cwd: directory,
      stdio: 'inherit',
      env: projectEnv(),
    });

  beforeAll(() => {
    directory = createTestProject('react', 'react-project');
    GENERATORS.forEach(([generator, ...args]) =>
      run('npx', [
        'nx',
        'generate',
        `@onecx/react-generator:${generator}`,
        ...args,
        '--non-interactive',
      ])
    );
  });

  afterAll(() => rmSync(directory, { recursive: true, force: true }));

  it('given every generator has run, when tested for CI, then the coverage thresholds are met', () => {
    run('npm', ['run', 'test:ci']);

    expect(existsSync(join(directory, 'reports/coverage/lcov.info'))).toBe(
      true
    );
  });

  it('given every generator has run, when built, then the type check and the build pass', () => {
    run('npm', ['run', 'build']);

    expect(
      existsSync(join(directory, 'dist/react-project-ui/index.html'))
    ).toBe(true);
  });

  it('given untested code, when tested for CI, then it fails', () => {
    const untested = join(directory, 'src/untested.ts');
    writeFileSync(untested, 'export const untested = () => 1;\n');

    const result = spawnSync('npm', ['run', 'test:ci'], {
      cwd: directory,
      encoding: 'utf8',
      env: projectEnv(),
    });

    expect(result.status).not.toBe(0);
    expect(result.stdout + result.stderr).toContain('threshold');
    rmSync(untested);
  });
});
