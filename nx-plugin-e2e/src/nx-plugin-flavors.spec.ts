import { execSync } from 'child_process';
import {
  createTestProject,
  createTestProjectFromSpec,
  projectEnv,
} from './test-project.utils';

// nx-plugin.spec.ts covers the ngrx flavor with an editable details page. The
// generated `test:ci` script fails below 100% coverage, so running it is the check.

function run(command: string, directory: string): void {
  execSync(command, { cwd: directory, stdio: 'inherit', env: projectEnv() });
}

/**
 * Every page type, and details pages that cannot be edited, with and without
 * delete. The generator tests show that a spec gives the same files as the
 * commands it replaces.
 */
const SPEC = `
version: 1
app:
  flavor: standalone-ngrx
features:
  - name: orders
    resource: Order
    pages:
      - type: search
      - type: details
  - name: invoices
    resource: Order
    pages:
      - type: search
      - type: details
        allowDelete: true
  - name: books
    resource: Book
    pages:
      - type: search
      - type: details
        editMode: true
        allowDelete: true
      - type: create-update
      - type: delete
      - type: ngrx-page
        pageName: Summary
        pageTitle: Summary
`;

describe('test coverage of a generated angular app', () => {
  let directory: string;

  beforeAll(() => {
    directory = createTestProject('angular', 'angular-project');
  });

  it('given a new app, when its tests run, then the coverage threshold is met', () => {
    expect(() =>
      run('npm run test:ci -- --skip-nx-cache', directory)
    ).not.toThrow();
  });
});

describe('a standalone-ngrx app created from a spec file', () => {
  let directory: string;

  beforeAll(() => {
    directory = createTestProjectFromSpec('standalone-project', SPEC);
  });

  it('given every page type, when its tests run and it is built, then coverage is met and the build passes', () => {
    expect(() => {
      run('npm run test:ci -- --skip-nx-cache', directory);
      run('npm run build', directory);
    }).not.toThrow();
  });
});
