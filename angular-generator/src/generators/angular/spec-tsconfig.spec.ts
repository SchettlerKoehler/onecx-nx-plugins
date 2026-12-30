/** @jest-environment node */
import { readJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import angularGenerator from './generator';

describe('TypeScript setup of the generated specs', () => {
  it('given an Angular app, when generated, then specs keep zone.js async support and the class fields of the app build', async () => {
    const tree = createTreeWithEmptyWorkspace();

    await angularGenerator(tree, { name: 'example' });

    // zone.js cannot follow the native async/await of es2017 and later.
    expect(readJson(tree, 'tsconfig.spec.json').compilerOptions).toMatchObject({
      target: 'es2016',
      useDefineForClassFields: false,
    });
  }, 300000);
});
