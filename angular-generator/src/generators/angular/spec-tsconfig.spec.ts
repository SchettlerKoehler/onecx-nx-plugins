/** @jest-environment node */
import { readJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import angularGenerator from './generator';

describe('TypeScript setup of the generated specs', () => {
  it('given an Angular app, when generated, then specs see the Vitest globals and the class fields of the app build', async () => {
    const tree = createTreeWithEmptyWorkspace();

    await angularGenerator(tree, { name: 'example' });

    expect(readJson(tree, 'tsconfig.spec.json').compilerOptions).toMatchObject({
      types: ['vitest/globals', 'node'],
      useDefineForClassFields: false,
    });
    expect(readJson(tree, 'tsconfig.json').references).toContainEqual({
      path: './tsconfig.spec.json',
    });
    expect(readJson(tree, 'tsconfig.app.json').exclude).toContain(
      'src/test-setup.ts'
    );
    // Vitest does not type-check, so the CI script has to.
    expect(readJson(tree, 'package.json').scripts['test:ci']).toBe(
      'tsc -p tsconfig.spec.json --noEmit && nx test --watch=false --coverage'
    );
  }, 300000);
});
