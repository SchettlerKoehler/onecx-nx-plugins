import { execSync, ExecSyncOptionsWithBufferEncoding } from 'child_process';
import { join } from 'path';
import { existsSync, readdirSync, readFileSync, rmSync } from 'fs';
import { createRequire } from 'module';
import { createTestProject, readResolvedTestProject } from './test-project.utils';

const NON_INTERACTIVE_KEY = 'non-interactive';
const projectName = 'test-project';
const featureName = 'test-feature';
const featureNameCustom = 'test-custom-feature';
const resourceName = 'TestResource';

describe('nx-plugin', () => {
  let projectDirectory: string;

  // The generated app's jest suite is CommonJS (jest-preset-angular's zone setup), so
  // it must not run with an inherited NODE_OPTIONS=--experimental-vm-modules: that
  // flag makes jest-resolve treat @angular/core's .mjs entry as ESM and refuse
  // require(), failing every suite with "Must use import to load ES Module". The
  // generated project neutralizes the flag via a targetDefault, but the e2e runner
  // drops it here as well so the generated app's scripts are exercised the way a
  // clean CI environment would run them.
  function projectEnv(): NodeJS.ProcessEnv {
    const env = { ...process.env };
    delete env.NODE_OPTIONS;
    return env;
  }

  const option: ExecSyncOptionsWithBufferEncoding = {
    stdio: 'inherit',
    env: projectEnv(),
  };

  beforeAll(() => {
    projectDirectory = createTestProject('ngrx', projectName);

    const project = JSON.parse(
      readFileSync(join(projectDirectory, 'project.json'), 'utf-8')
    );
    const resolved = readResolvedTestProject(projectDirectory, project.name);
    expect(resolved.targets.build.executor).toBe('nx:run-commands');
    expect(resolved.targets.build.options.command).toBe('rspack build');
    expect(resolved.targets.serve.executor).toBe('nx:run-commands');
    expect(resolved.targets.serve.options.command).toBe('rspack serve');
    expect(resolved.targets.test.executor).toBe('nx:run-commands');
    expect(resolved.targets.test.options.command).toBe('jest');
    expect(resolved.targets.lint.executor).toBe('nx:run-commands');
    expect(resolved.targets.lint.options.command).toBe('eslint ./src');
    expect(existsSync(join(projectDirectory, 'webpack.config.js'))).toBe(false);
    const installedGenerator = JSON.parse(
      readFileSync(
        join(
          projectDirectory,
          'node_modules/@onecx/angular-generator/package.json'
        ),
        'utf-8'
      )
    );
    expect(installedGenerator.name).toBe('@onecx/angular-generator');
    expect(installedGenerator.version).toBe('0.0.0-e2e');
  });

  afterAll(() => {
    // Cleanup the test project
    // rmSync(projectDirectory, {
    //   recursive: true,
    //   force: true,
    // });
    return;
    //Delete files to make it easier to compare with original
    rmSync(join(projectDirectory, 'node_modules'), {
      recursive: true,
      force: true,
    });
    rmSync(join(projectDirectory, 'dist'), {
      recursive: true,
      force: true,
    });
    rmSync(join(projectDirectory, '.angular'), {
      recursive: true,
      force: true,
    });
    rmSync(join(projectDirectory, '.nx'), {
      recursive: true,
      force: true,
    });
  });

  it('should be installed', () => {
    // npm ls will fail if the package is not installed properly
    execSync('npm ls @onecx/angular-generator', {
      cwd: projectDirectory,
      stdio: 'inherit',
    });
    execSync(`nx run build --skip-nx-cache`, {
      cwd: projectDirectory,
      stdio: 'inherit',
      env: projectEnv(),
    });
    const project = JSON.parse(
      readFileSync(join(projectDirectory, 'project.json'), 'utf-8')
    );
    const outputDirectory = join(
      projectDirectory,
      project.targets.build.outputs[0].replace('{workspaceRoot}/', '')
    );
    const styleFiles = readdirSync(outputDirectory).filter((file) =>
      /^styles(?:\.[^.]+)?\.css$/.test(file)
    );
    expect(styleFiles.length).toBeGreaterThan(0);
    const styles = styleFiles
      .map((file) => readFileSync(join(outputDirectory, file), 'utf-8'))
      .join('\n');
    expect(styles).toMatch(/\.grid\s*\{/);
    expect(styles).toMatch(/\.pi-check:before\s*\{/);

    execSync(`npm run test:ci -- --skip-nx-cache`, {
      cwd: projectDirectory,
      stdio: 'inherit',
      env: projectEnv(),
    });
  });

  it('should build the remote and expose Module Federation', () => {
    // The generated app builds with the Rspack build target and, because its rspack config
    // wires the ModuleFederationPlugin, the production build must emit the remote entry.
    const tcOption = { ...option, cwd: projectDirectory };
    execSync(`nx run build --skip-nx-cache`, tcOption);
    const project = JSON.parse(
      readFileSync(join(projectDirectory, 'project.json'), 'utf-8')
    );
    expect(
      existsSync(
        join(
          projectDirectory,
          project.targets.build.outputs[0].replace('{workspaceRoot}/', ''),
          'remoteEntry.js'
        )
      )
    ).toBe(true);
  });

  it('should extract i18n messages', () => {
    // The extract-i18n target builds through the shadow @angular/build application target
    // rather than the Rspack build, then writes a translation bundle at the app root.
    const tcOption = { ...option, cwd: projectDirectory };
    execSync(`nx run extract-i18n --skip-nx-cache`, tcOption);
    const xlfFile = join(projectDirectory, 'messages.xlf');
    expect(existsSync(xlfFile)).toBe(true);
    // A successful run writes a non-empty serialized XLIFF bundle.
    expect(readFileSync(xlfFile, 'utf-8').length).toBeGreaterThan(0);
  });

  it('should generate a Rspack-based build/serve setup', () => {
    // The generated app must build/serve with the Rspack executors instead of webpack.
    expect(existsSync(join(projectDirectory, 'rspack.config.js'))).toBe(true);
    expect(existsSync(join(projectDirectory, 'onecx-patch.loader.js'))).toBe(
      true
    );

    const packageJson = JSON.parse(
      readFileSync(join(projectDirectory, 'package.json'), 'utf-8')
    );
    expect(packageJson.scripts.start).toBe('nx serve --host 0.0.0.0');

    const project = JSON.parse(
      readFileSync(join(projectDirectory, 'project.json'), 'utf-8')
    );
    const resolved = readResolvedTestProject(projectDirectory, project.name);
    expect(resolved.targets.build.executor).toBe('nx:run-commands');
    expect(resolved.targets.build.options.command).toBe('rspack build');
    expect(project.targets.build.outputs).toEqual([
      `{workspaceRoot}/dist/${project.name}`,
    ]);
    expect(resolved.targets.serve.executor).toBe('nx:run-commands');
    expect(resolved.targets.serve.options.command).toBe('rspack serve');
    expect(project.targets.serve.configurations.production.args).toEqual([
      '--node-env=production',
    ]);
    expect(project.targets['build-i18n'].executor).toBe(
      '@angular/build:application'
    );
    expect(project.targets['build-i18n'].options.browser).toBe('./src/main.ts');
    expect(project.targets['extract-i18n'].executor).toBe(
      '@angular/build:extract-i18n'
    );
    expect(project.targets['extract-i18n'].options.buildTarget).toBe(
      `${project.name}:build-i18n`
    );

    // The rspack config must wire the OneCX patch-loader into module.rules (not a no-op).
    const rspackConfig = readFileSync(
      join(projectDirectory, 'rspack.config.js'),
      'utf-8'
    );
    expect(rspackConfig).toContain('@module-federation/enhanced/rspack');
    expect(rspackConfig).toContain("require('./onecx-patch.loader.js')");
    expect(rspackConfig).toContain('getOneCXRspackPatchLoaderRule');
    expect(rspackConfig).toContain('importMeta: false');

    // Execute the generated patch-loader to prove it provides real protection (the
    // "bug fixed" DoD): it must rewrite the runtime DOM creation of the patched
    // packages into calls to the OneCX host hooks, forwarding the ORIGINAL element
    // arguments together with a synthesized context object
    // (`{"this": this, "arguments": Array.from(arguments)}`), matching the
    // `ModifySourcePlugin` `ReplaceOperation('all', ...)` semantics of the shell's
    // `source-patch.loader.js`. If the loader were a no-op the patched output would
    // equal the raw source and these assertions would fail.
    const patchLoader = createRequire(
      join(projectDirectory, 'onecx-patch.loader.js')
    )(join(projectDirectory, 'onecx-patch.loader.js'));
    const patchRule = patchLoader.getOneCXRspackPatchLoaderRule();
    expect(
      patchRule.test.test(
        '/workspace/node_modules/@openng/optimus-ui/fesm2022/base.mjs'
      )
    ).toBe(true);
    expect(
      patchRule.test.test(
        'C:\\workspace\\node_modules\\@openng\\optimus-ui-utils\\dist\\dom.mjs'
      )
    ).toBe(true);
    expect(
      patchRule.test.test(
        '/workspace/node_modules/@angular/platform-browser/fesm2022/browser.mjs'
      )
    ).toBe(true);
    expect(
      patchRule.test.test('/workspace/node_modules/primeng/fesm2022/index.mjs')
    ).toBe(false);
    expect(
      patchRule.test.test('/workspace/node_modules/app-code/openng/main.js')
    ).toBe(false);
    const optimusSource =
      'const el = document.createElement("div"); Theme.setLoadedStyleName("x"); Base.setLoadedStyleName("y");';
    const patched = patchLoader.call(
      {
        resourcePath:
          '/workspace/node_modules/@openng/optimus-ui/fesm2022/base.mjs',
      },
      optimusSource
    );
    expect(patched).toContain(
      'document.createOnecxElement({"this": this, "arguments": Array.from(arguments)},"div")'
    );
    expect(patched).toContain('(function(_){})');
    expect(patched).not.toContain('document.createElement("div")');
    expect(patched).not.toContain('Theme.setLoadedStyleName');
    expect(patched).not.toContain('Base.setLoadedStyleName');
    // The platform-browser patch only fires inside @angular/platform-browser.
    const sharedStylesHostSource = "this.doc.createElement('style')";
    const patchedSharedStylesHost = patchLoader.call(
      {
        resourcePath:
          '/workspace/node_modules/@angular/platform-browser/fesm2022/browser.mjs',
      },
      sharedStylesHostSource
    );
    expect(patchedSharedStylesHost).toBe(
      "this.doc.createElementFromSharedStylesHost({'this': this, 'arguments': Array.from(arguments)},'style')"
    );
    // The rewritten modules call the host hooks, which must exist in a freshly
    // generated app or serving it crashes (the host is not present when the app
    // runs standalone). The generated polyfills ship defaults that delegate back
    // to the native `document.createElement`, so the hooks resolve and a shell
    // host can still override them.
    const polyfills = readFileSync(
      join(projectDirectory, 'src', 'polyfills.ts'),
      'utf-8'
    );
    expect(polyfills).toContain('createOnecxElement');
    expect(polyfills).toContain('createElementFromSharedStylesHost');
    expect(polyfills).toContain('createElementFromPrimeNg');
  });

  beforeEach(() => {
    console.log('########################################################');
  });

  describe('use presettings', () => {
    it('should add a feature', () => {
      const tcOption = { ...option, cwd: projectDirectory };
      const parameterString = getParameterAsString([]);
      console.log('### ==> should add a feature ###########################');

      execSync(
        `nx generate @onecx/angular-generator:feature ${featureName} --resource=${resourceName} ${parameterString}`,
        tcOption
      );
      execSync(`nx run build --skip-nx-cache`, tcOption);
      execSync(`npm run test:ci -- --skip-nx-cache`, tcOption);
    });

    it('should add a search page', () => {
      const tcOption = { ...option, cwd: projectDirectory };
      const parameterString = getParameterAsString([]);
      console.log('### ==> should add a search page #######################');

      execSync(
        `nx generate @onecx/angular-generator:search ${featureName} --resource=${resourceName} ${parameterString}`,
        tcOption
      );
      execSync(`nx run build --skip-nx-cache`, tcOption);
      execSync(`npm run test:ci -- --skip-nx-cache`, tcOption);
    });

    it('should add a details page', () => {
      const tcOption = { ...option, cwd: projectDirectory };
      const parameterString = getParameterAsString([
        { key: 'editMode', value: 'true' },
        { key: 'allowDelete', value: 'true' },
      ]);
      console.log('### ==> should add a details page #######################');

      execSync(
        `nx generate @onecx/angular-generator:details ${featureName} --resource=${resourceName} ${parameterString}`,
        tcOption
      );
      execSync(`nx run build --skip-nx-cache`, tcOption);
      execSync(`npm run test:ci -- --skip-nx-cache`, tcOption);
    });

    it('should add a create-update dialog', () => {
      const tcOption = { ...option, cwd: projectDirectory };
      const parameterString = getParameterAsString([]);
      console.log(
        '### ==> should add a create-update dialog #######################'
      );

      execSync(
        `nx generate @onecx/angular-generator:create-update ${featureName} --resource=${resourceName} ${parameterString} --verbose`,
        tcOption
      );
      execSync(`nx run build --skip-nx-cache`, tcOption);
      execSync(`npm run test:ci -- --skip-nx-cache`, tcOption);
    });

    it('should add a delete dialog', () => {
      const tcOption = { ...option, cwd: projectDirectory };
      const parameterString = getParameterAsString([]);
      console.log('### ==> should add a delete dialog #######################');

      execSync(
        `nx generate @onecx/angular-generator:delete ${featureName} --resource=${resourceName} ${parameterString} --verbose`,
        tcOption
      );
      execSync(`nx run build --skip-nx-cache`, tcOption);
      execSync(`npm run test:ci -- --skip-nx-cache`, tcOption);
    });

    it('should add an empty ngrx-page', () => {
      const tcOption = { ...option, cwd: projectDirectory };
      const parameterString = getParameterAsString([
        {
          key: 'pageName',
          value: 'Test',
        },
        {
          key: 'pageTitle',
          value: 'Page Title',
        },
      ]);
      console.log(
        '### ==> should add an empty ngrx-page #######################'
      );

      execSync(
        `nx generate @onecx/angular-generator:ngrx-page ${featureName} ${parameterString}`,
        tcOption
      );
      execSync(`nx run build --skip-nx-cache`, tcOption);
      execSync(`npm run test:ci -- --skip-nx-cache`, tcOption);
    });
  });

  describe('use custom names instead presettings', () => {
    it('should add a custom named feature', () => {
      const tcOption = { ...option, cwd: projectDirectory };
      const parameterString = getParameterAsString([
        { key: 'resource', value: 'CustomDataObject' },
      ]);
      console.log('### ==> should add a custom named feature ################');

      execSync(
        `nx generate @onecx/angular-generator:feature ${featureNameCustom} ${parameterString} --verbose`,
        tcOption
      );
      execSync(`nx run build --skip-nx-cache`, tcOption);
      execSync(`npm run test:ci -- --skip-nx-cache`, tcOption);
    });

    it('should add a custom named search page', () => {
      const tcOption = { ...option, cwd: projectDirectory };
      const parameterString = getParameterAsString([
        { key: 'resource', value: 'CustomDataObject' },
        { key: 'searchRequestName', value: 'CustomDataObjectSearchRequest' },
        { key: 'searchResponseName', value: 'CustomDataObjectSearchResponse' },
      ]);
      console.log('### ==> should add a custom named search page ############');

      execSync(
        `nx generate @onecx/angular-generator:search ${featureNameCustom} ${parameterString} --verbose`,
        tcOption
      );
      execSync(`nx run build --skip-nx-cache`, tcOption);
      execSync(`npm run test:ci -- --skip-nx-cache`, tcOption);
    });

    it('should add a custom named details page', () => {
      const tcOption = { ...option, cwd: projectDirectory };
      const parameterString = getParameterAsString([
        { key: 'editMode', value: 'true' },
        { key: 'allowDelete', value: 'true' },
        { key: 'updateRequestName', value: 'CustomDataObjectUpdateRequest' },
        { key: 'updateResponseName', value: 'CustomDataObjectUpdateResponse' },
        { key: 'resource', value: 'CustomDataObject' },
        { key: 'getResponseName', value: 'CustomDataObjectGetResponse' },
      ]);
      console.log('### ==> should add a custom named details page ###########');

      execSync(
        `nx generate @onecx/angular-generator:details ${featureNameCustom} ${parameterString} --verbose`,
        tcOption
      );
      execSync(`nx run build --skip-nx-cache`, tcOption);
      execSync(`npm run test:ci -- --skip-nx-cache`, tcOption);
    });

    it('should add a custom named create-update dialog', () => {
      const tcOption = { ...option, cwd: projectDirectory };
      const parameterString = getParameterAsString([
        { key: 'resource', value: 'CustomDataObject' },
        { key: 'createRequestName', value: 'CustomDataObjectCreateRequest' },
        { key: 'createResponseName', value: 'CustomDataObjectCreateResponse' },
        { key: 'updateRequestName', value: 'CustomDataObjectUpdateRequest' },
        { key: 'updateResponseName', value: 'CustomDataObjectUpdateResponse' },
      ]);
      console.log('### ==> should add a custom named create-update dialog ##');

      execSync(
        `nx generate @onecx/angular-generator:create-update ${featureNameCustom} ${parameterString} --verbose`,
        tcOption
      );
      execSync(`nx run build --skip-nx-cache`, tcOption);
      execSync(`npm run test:ci -- --skip-nx-cache`, tcOption);
    });

    it('should add a custom named delete dialog', () => {
      const tcOption = { ...option, cwd: projectDirectory };
      const parameterString = getParameterAsString([
        { key: 'resource', value: 'CustomDataObject' },
        { key: 'deleteRequestName', value: 'CustomDataObjectDeleteRequest' },
        { key: 'deleteResponseName', value: 'CustomDataObjectDeleteResponse' },
      ]);
      console.log('### ==> should add a custom named delete dialog ##########');

      execSync(
        `nx generate @onecx/angular-generator:delete ${featureNameCustom} ${parameterString} --verbose`,
        tcOption
      );
      execSync(`nx run build --skip-nx-cache`, tcOption);
      execSync(`npm run test:ci -- --skip-nx-cache`, tcOption);
    });
  });

  describe('extras', () => {
    it('should add pre commit validation', () => {
      const tcOption = { ...option, cwd: projectDirectory };
      const parameterString = getParameterAsString([
        { key: 'enableEslint', value: true },
        { key: 'enableConventionalCommits', value: true },
        { key: 'enableDetectSecrets', value: true },
      ]);
      console.log('### ==> should add pre commit validation #################');

      execSync(
        `nx generate @onecx/angular-generator:pre-commit-validation ${parameterString} --verbose`,
        tcOption
      );
      execSync(`nx run build --skip-nx-cache`, tcOption);
      execSync(`npm run test:ci -- --skip-nx-cache`, tcOption);
    });
  });
});

/**
 * Creates a string of CLI parameters from the given array of key-value pairs, adding a non-interactive parameter to ensure the generators run without blocking for user input.
 * @param parameters Array of key-value pairs representing CLI parameters
 * @returns A string of CLI parameters
 */
function getParameterAsString(parameters: { key: string; value: unknown }[]) {
  // As tests are non-interactive, not-added but required items will block the test
  const nonInteractiveParameter = {
    key: NON_INTERACTIVE_KEY,
    value: true,
  };
  return [nonInteractiveParameter, ...parameters]
    .map((o) => `--${o.key} ${o.value}`)
    .join(' ');
}
