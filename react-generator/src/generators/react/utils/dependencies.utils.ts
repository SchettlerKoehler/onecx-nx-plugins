import { addDependenciesToPackageJson, Tree } from '@nx/devkit';

export const NX_VERSION = '24.2.1';

const ONECX_VERSION = '^8.12.0';
const REACT_VERSION = '^19.0.0';

const DEPENDENCIES = {
  '@onecx/accelerator': ONECX_VERSION,
  '@onecx/react-utils': ONECX_VERSION,
  '@onecx/react-remote-components': ONECX_VERSION,
  '@onecx/react-integration-interface': ONECX_VERSION,
  '@onecx/react-webcomponents': ONECX_VERSION,
  '@onecx/react-auth': ONECX_VERSION,
  '@onecx/integration-interface': ONECX_VERSION,
  '@r2wc/react-to-web-component': '^2.1.1',
  react: REACT_VERSION,
  'react-dom': REACT_VERSION,
  'react-router': '^7.13.0',
  'react-i18next': '16.5.4',
  i18next: '^26.3.4',
  primereact: '^10.9.7',
  primeicons: '^7.0.0',
  primeflex: '^4.0.0',
  // 2.0.3 has an XSS advisory
  quill: '2.0.2',
  'chart.js': '^4.5.0',
  '@tanstack/react-query': '^5.62.0',
};

const DEV_DEPENDENCIES = {
  '@nx/vite': NX_VERSION,
  '@nx/vitest': NX_VERSION,
  '@nx/eslint': NX_VERSION,
  '@nx/eslint-plugin': NX_VERSION,
  '@nx/react': NX_VERSION,
  '@nx/js': NX_VERSION,
  '@nx/web': NX_VERSION,
  '@nx/workspace': NX_VERSION,
  '@openapitools/openapi-generator-cli': '^2.16.3',
  '@swc-node/register': '~1.11.1',
  '@swc/cli': '~0.8.2',
  '@swc/core': '^1.15.8',
  '@swc/helpers': '~0.5.11',
  '@vitejs/plugin-react': '^5.1.1',
  '@vitest/ui': '^4.1.7',
  '@eslint/js': '^9.8.0',
  eslint: '^9.8.0',
  'eslint-config-prettier': '^10.0.0',
  'eslint-plugin-import': '2.31.0',
  'eslint-plugin-prettier': '^5.2.1',
  'eslint-plugin-jsx-a11y': '^6.10.0',
  'eslint-plugin-react': '^7.37.0',
  'eslint-plugin-react-hooks': '^5.0.0',
  nx: NX_VERSION,
  prettier: '^3.7.4',
  'sonar-scanner': '^3.1.0',
  typescript: '^5.9.3',
  vite: '^7.1.7',
  vitest: '^4.1.7',
  '@vitest/coverage-v8': '^4.1.7',
  jsdom: '^27.0.1',
  '@module-federation/vite': '^1.26.3',
  'vite-plugin-static-copy': '^4.1.0',
  '@testing-library/dom': '^10.0.0',
  '@testing-library/jest-dom': '^6.0.0',
  '@testing-library/react': '^16.0.0',
  '@types/react': '^19.0.0',
  '@types/react-dom': '^19.0.0',
  '@types/node': '^22.0.0',
  '@types/postcss-import': '^14.0.3',
  'postcss-import': '^16.1.1',
};

export function addReactDependencies(tree: Tree): void {
  addDependenciesToPackageJson(tree, DEPENDENCIES, DEV_DEPENDENCIES);
}
