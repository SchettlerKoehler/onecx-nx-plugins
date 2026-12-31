import { Tree } from '@nx/devkit';

/** The global that a generated spec mocks with: `vi` (Vitest) or `jest`. */
export type MockApi = 'jest' | 'vi';

const JEST_CONFIGS = ['ts', 'cts', 'mts', 'js', 'cjs', 'mjs'].map(
  (extension) => `jest.config.${extension}`
);

/** Apps generated before Vitest keep Jest; a Jest configuration marks them. */
export function detectMockApi(tree: Tree): MockApi {
  return JEST_CONFIGS.some((file) => tree.exists(file)) ? 'jest' : 'vi';
}
