/** @jest-environment node */
import { readJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import presetGenerator from '../preset/generator';

describe('generated Angular app openapi-generator setup', () => {
  const argv = process.argv;
  beforeAll(() => {
    process.argv = [...argv, '--non-interactive'];
  });
  afterAll(() => {
    process.argv = argv;
  });

  it('pins the generator version and shares the jar between apps', async () => {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    await presetGenerator(tree, { name: 'example', flavor: 'ngrx' });

    // Without a pinned version the CLI asks Maven Central for "latest" on first
    // use; without a shared storageDir every app downloads its own jar.
    expect(readJson(tree, 'openapitools.json')['generator-cli']).toEqual({
      version: '7.28.0',
      storageDir: '~/.openapi-generator-cli/versions',
    });
  }, 120000);
});
