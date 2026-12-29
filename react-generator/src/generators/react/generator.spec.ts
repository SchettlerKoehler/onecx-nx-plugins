/** @jest-environment node */
import { readJson, Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import reactGenerator from './generator';
import presetGenerator from '../preset/generator';
import { parse } from 'yaml';

const normalizeSource = (source: string) =>
  source.replace(/"/g, "'").replace(/\s+/g, ' ');

const argv = process.argv;
beforeAll(() => {
  process.argv = [...argv, '--non-interactive'];
});
afterAll(() => {
  process.argv = argv;
});

function expectGeneratedStyling(tree: Tree, styles: 'primeflex' | 'tailwind') {
  const welcome = tree.read('src/pages/Welcome.tsx', 'utf8');
  expect(welcome).toContain('rel="noopener noreferrer"');
  if (styles === 'tailwind') {
    expect(welcome).toContain('Welcome to OneCX Example');
    expect(welcome).toContain('https://tailwindcss.com');
    expect(welcome).toContain('justify-center');
    expect(tree.read('src/styles.css', 'utf8')).toContain(
      "@plugin 'tailwindcss-primeui'"
    );
    expect(readJson(tree, 'package.json').devDependencies).toMatchObject({
      tailwindcss: '^4.0.0',
      '@tailwindcss/vite': '^4.0.0',
      'tailwindcss-primeui': '^0.3.0',
    });
  } else {
    expect(welcome).toContain('https://primeflex.org');
  }
  const vite = normalizeSource(tree.read('vite.config.ts', 'utf8'));
  expect(vite).toContain("mode === 'test' ? [] : [federation(mfConfig)]");
  expect(vite).toContain(
    `base: mode === 'production' ? '/mfe/onecx-example/' : '/'`
  );
  expect(vite.includes('tailwindcss()')).toBe(styles === 'tailwind');
  expect(readJson(tree, 'tsconfig.spec.json').include).toContain(
    'src/setupTests.ts'
  );
}

describe('React quality guardrails', () => {
  it.each([
    [undefined, 'orders-ui', 'ordersUi', 'OrdersUiModule', 'orders-bff'],
    ['', 'orders-ui', 'ordersUi', 'OrdersUiModule', 'orders-bff'],
    [
      'onecx',
      'onecx-orders-ui',
      'onecxOrdersUi',
      'OnecxOrdersUiModule',
      'onecx-orders-bff',
    ],
    [
      'acme',
      'acme-orders-ui',
      'acmeOrdersUi',
      'AcmeOrdersUiModule',
      'acme-orders-bff',
    ],
  ])(
    'wires appPrefix=%s throughout the React preset',
    async (appPrefix, appName, remoteName, moduleName, bffName) => {
      const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
      await presetGenerator(tree, {
        name: 'orders',
        flavor: 'react',
        ...(appPrefix !== undefined ? { appPrefix } : {}),
      });

      const content = (path: string) => {
        const value = tree.read(path, 'utf8');
        if (value === null) throw new Error(`Missing generated file: ${path}`);
        return value;
      };
      expect(readJson(tree, 'package.json').name).toBe(appName);
      expect(
        readJson(tree, 'package.json').dependencies[
          '@onecx/react-webcomponents'
        ]
      ).toBeDefined();
      const project = readJson(tree, 'project.json');
      expect(project.name).toBe(appName);
      expect(project.targets.build.options.outputPath).toBe(`dist/${appName}`);
      const vite = normalizeSource(content('vite.config.ts'));
      expect(vite).toContain(`name: '${remoteName}'`);
      expect(vite).toContain(`'./${moduleName}': './src/bootstrap.ts'`);
      expect(vite).toContain(`outDir: 'dist/${appName}'`);
      expect(vite).toContain("'/mfe/onecx-orders/'");
      expect(vite).toContain(`target: 'http://${bffName}:8080'`);
      expect(vite).toContain("'/bff':");
      const values = parse(content('helm/values.yaml'));
      expect(values.productName).toBe('onecx-orders');
      expect(values.app.routing.path).toBe('/mfe/onecx-orders/');
      expect(content('src/App.tsx')).toContain("PRODUCT_NAME: 'onecx-orders'");
      expect(values.app.name).toBe(appName);
      expect(values.app.image.repository).toBe(`onecx-apps/${appName}`);
      expect(values.app.operator.microfrontend.specs.main).toMatchObject({
        remoteName,
        exposedModule: `./${moduleName}`,
        tagName: `${appName}-component`,
      });
      expect(values.app.operator.microservice.spec.name).toBe(appName);
      expect(parse(content('helm/Chart.yaml')).name).toBe(appName);
      expect(content('src/bootstrap.ts')).toContain(`'${appName}-component'`);
      expect(content('src/bootstrap.test.ts')).toContain(
        `'${appName}-component'`
      );
      expect(content('Dockerfile')).toContain(
        `COPY dist/${appName}/ $DIR_HTML`
      );
      expect(content('Dockerfile')).toContain(`http://${bffName}:8080/`);
      expect(parse(content('src/assets/api/openapi-bff.yaml')).servers).toEqual(
        [{ url: `http://${bffName}:8080/` }]
      );
    },
    300000
  );

  it.each(['primeflex', 'tailwind'] as const)(
    'installs quality checks for %s styling',
    async (styles) => {
      const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
      await reactGenerator(tree, { name: 'example', styles, aiTool: 'none' });

      expectGeneratedStyling(tree, styles);

      expect(tree.exists('.husky/pre-commit')).toBe(true);
      expect(tree.exists('scripts/pre-commit-qa')).toBe(true);
      expect(readJson(tree, 'package.json')).toMatchObject({
        scripts: {
          prepare: 'husky',
          lint: 'npm run lint:eslint && npm run lint:styles',
          prettier: 'prettier --check .',
          'sonar:scan': 'sonar-scanner',
        },
        devDependencies: {
          husky: '^9.1.7',
          'stylelint-config-standard': '^38.0.0',
        },
      });
      expect(readJson(tree, 'package.json').scripts.sonar).toBeUndefined();
      expect(
        readJson(tree, '.stylelintrc.json').rules['at-rule-no-unknown'][1]
          .ignoreAtRules
      ).toContain('theme');
    },
    300000
  );
});

it('given the default AI tool, when generated, then it includes agent guidance', async () => {
  const tree = createTreeWithEmptyWorkspace();
  await reactGenerator(tree, { name: 'example', styles: 'primeflex' });
  expect(tree.read('AGENTS.md', 'utf8')).toContain(
    'Mock collaborators and external modules, not the unit under test'
  );
  expect(tree.read('AGENTS.md', 'utf8')).toContain('onecx-guardrail" --staged');
  expect(tree.exists('.github/copilot-instructions.md')).toBe(false);
}, 300000);

it('given Copilot, when generated, then its guidance is in AGENTS.md', async () => {
  const tree = createTreeWithEmptyWorkspace();
  await reactGenerator(tree, {
    name: 'example',
    styles: 'tailwind',
    aiTool: 'copilot',
  });
  const instructions = tree.read('AGENTS.md', 'utf8');
  expect(instructions).toContain(
    'Mock collaborators and external modules, not the unit under test'
  );
  expect(instructions).toContain('onecx-guardrail" --staged');
  expect(instructions).toContain('## Tailwind CSS');
  expect(instructions).not.toContain('## PrimeFlex');
  expect(
    tree.exists(
      '.github/instructions/frontend-styling-tailwind.instructions.md'
    )
  ).toBe(true);
  expect(tree.exists('.github/copilot-instructions.md')).toBe(false);
}, 300000);

it('given Copilot and PrimeFlex, when generated, then Tailwind guidance is omitted', async () => {
  const tree = createTreeWithEmptyWorkspace();
  await reactGenerator(tree, {
    name: 'example',
    styles: 'primeflex',
    aiTool: 'copilot',
  });
  expect(tree.read('AGENTS.md', 'utf8')).toContain('## PrimeFlex');
  expect(
    tree.exists(
      '.github/instructions/frontend-styling-tailwind.instructions.md'
    )
  ).toBe(false);
}, 300000);

it('given Copilot and Tailwind styling, when generated, then the Tailwind styling rule ships', async () => {
  const tree = createTreeWithEmptyWorkspace();
  await reactGenerator(tree, {
    name: 'example',
    styles: 'tailwind',
    aiTool: 'copilot',
  });
  expect(
    tree.read(
      '.github/instructions/frontend-styling-tailwind.instructions.md',
      'utf8'
    )
  ).toContain('## FRONTEND');
}, 300000);

it('given Copilot and PrimeFlex styling, when generated, then no styling rule ships', async () => {
  const tree = createTreeWithEmptyWorkspace();
  await reactGenerator(tree, {
    name: 'example',
    styles: 'primeflex',
    aiTool: 'copilot',
  });
  expect(
    tree.exists(
      '.github/instructions/frontend-styling-tailwind.instructions.md'
    )
  ).toBe(false);
  expect(
    tree.exists(
      '.github/instructions/frontend-styling-primeflex.instructions.md'
    )
  ).toBe(false);
}, 300000);

it('pins the openapi-generator version and shares the jar between apps', async () => {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await presetGenerator(tree, { name: 'orders', flavor: 'react' });

  // Without a pinned version the CLI asks Maven Central for "latest" on first
  // use; without a shared storageDir every app downloads its own jar.
  expect(readJson(tree, 'openapitools.json')['generator-cli']).toEqual({
    version: '7.28.0',
    storageDir: '~/.openapi-generator-cli/versions',
  });
}, 120000);
