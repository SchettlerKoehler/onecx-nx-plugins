import { execFileSync, spawnSync } from 'child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { delimiter, join } from 'path';
import {
  createTestProjectFromSpec,
  projectEnv,
  readResolvedTestProject,
} from './test-project.utils';

const projectName = 'react-project';

const SPEC = `
version: 1
app:
  flavor: react
features:
  - name: book
    resource: Book
    pages:
      - type: search
      - type: details
        editMode: true
        allowDelete: true
      - type: page
        pageName: Summary
        pageTitle: Summary
`;
// added to the finished app by the generator itself
const ADDITION = `
version: 1
features:
  - name: car
    pages:
      - type: search
      - type: details
`;

describe('react app', () => {
  let projectDirectory: string;

  function build() {
    return spawnSync('npm', ['run', 'build'], {
      cwd: projectDirectory,
      encoding: 'utf8',
      env: projectEnv(),
    });
  }

  // npm 10 keeps the packages that `create-nx-workspace` installed before the
  // app had its overrides, so this app is created with it
  beforeAll(() => {
    const npm10 = mkdtempSync(join(tmpdir(), 'onecx-npm10-'));
    const path = process.env.PATH;
    try {
      execFileSync('npm', ['install', '--prefix', npm10, 'npm@10'], {
        stdio: 'inherit',
      });
      process.env.PATH = [join(npm10, 'node_modules/.bin'), path].join(
        delimiter
      );
      projectDirectory = createTestProjectFromSpec(projectName, SPEC);
    } finally {
      process.env.PATH = path;
      rmSync(npm10, { recursive: true, force: true });
    }
    writeFileSync(join(projectDirectory, 'more.yaml'), ADDITION);
    execFileSync(
      'npx',
      [
        'nx',
        'generate',
        '@onecx/react-generator:from-spec',
        '--file=more.yaml',
      ],
      { cwd: projectDirectory, stdio: 'inherit', env: projectEnv() }
    );
  }, 900_000);

  it('given a generated app, when Nx resolves it, then it has every target with its outputs', () => {
    const { name } = JSON.parse(
      readFileSync(join(projectDirectory, 'project.json'), 'utf8')
    );

    const { targets } = readResolvedTestProject(projectDirectory, name);

    expect(Object.keys(targets)).toEqual(
      expect.arrayContaining(['build', 'serve', 'test', 'lint', 'typecheck'])
    );
    expect(targets.build.outputs).toEqual([`{projectRoot}/dist/${name}`]);
    expect(targets.test.outputs).toEqual(['{projectRoot}/reports/coverage']);
  }, 120_000);

  it('given an app with features from spec files, when it is built and tested, then both pass', () => {
    execFileSync('npm', ['run', 'test:ci'], {
      cwd: projectDirectory,
      stdio: 'inherit',
      env: projectEnv(),
    });

    const result = build();

    expect(result.status).toBe(0);
  }, 600_000);

  it('given a type error, when the app is built, then the build fails', () => {
    const invalid = join(projectDirectory, 'src/type-error.ts');
    writeFileSync(invalid, "export const count: number = 'one';\n");
    try {
      const result = build();

      expect(result.status).not.toBe(0);
      expect(result.stdout + result.stderr).toContain('TS2322');
    } finally {
      rmSync(invalid);
    }
  }, 300_000);
});
