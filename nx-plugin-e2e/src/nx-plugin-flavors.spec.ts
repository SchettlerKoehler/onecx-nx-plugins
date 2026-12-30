import { execSync } from 'child_process';
import { createTestProject, projectEnv } from './test-project.utils';

// nx-plugin.spec.ts covers the ngrx flavor with an editable details page. The
// generated `test:ci` script fails below 100% coverage, so running it is the check.

function run(command: string, directory: string): void {
  execSync(command, { cwd: directory, stdio: 'inherit', env: projectEnv() });
}

function generate(generator: string, directory: string): void {
  run(
    `npx nx generate @onecx/angular-generator:${generator} --no-interactive`,
    directory
  );
}

/** A feature with a search page and a details page that cannot be edited. */
function generateReadOnlyFeature(
  directory: string,
  feature: string,
  detailsOptions: string
): void {
  generate(`feature ${feature} --resource=Order`, directory);
  generate(`search ${feature} --resource=Order`, directory);
  generate(
    `details ${feature} --resource=Order --editMode false ${detailsOptions}`,
    directory
  );
}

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

describe('test coverage of a generated standalone-ngrx app', () => {
  let directory: string;

  beforeAll(() => {
    directory = createTestProject('standalone-ngrx', 'standalone-project');
    generateReadOnlyFeature(directory, 'orders', '--allowDelete false');
    generateReadOnlyFeature(directory, 'invoices', '--allowDelete true');
  });

  it('given read-only details pages with and without delete, when its tests run, then the coverage threshold is met', () => {
    expect(() =>
      run('npm run test:ci -- --skip-nx-cache', directory)
    ).not.toThrow();
  });
});
