/** @jest-environment node */
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';

import reactGenerator from './generator';

const argv = process.argv;
beforeAll(() => {
  process.argv = ['node', 'nx', '--non-interactive'];
});
afterAll(() => {
  process.argv = argv;
});

it.each(['none', 'github', 'gitlab'] as const)(
  'given ci=%s, when generated, then the tests must cover everything and report to reports/coverage',
  async (ci) => {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });

    await reactGenerator(tree, { name: 'shop', ci });

    const config = tree.read('vite.config.ts', 'utf8');
    expect(config).toContain("reportsDirectory: 'reports/coverage'");
    expect(config).toMatch(/reporter: \[[^\]]*'lcov'/);
    expect(config).toContain(
      'thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 }'
    );
  }
);
