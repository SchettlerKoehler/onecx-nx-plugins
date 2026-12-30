/** @jest-environment node */
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import presetGenerator from '../preset/generator';
import featureGenerator from '../feature/generator';
import searchGenerator from './generator';
import { bookOptions } from '../shared/book-workflow.test-utils';

const DECLARATION = 'export const metaReducers: MetaReducer<State>[] =';

describe('search generator on an app of an earlier release', () => {
  it.each([
    ['on one line', `${DECLARATION} isDevMode() ? [] : [];`],
    ['wrapped by Prettier', `${DECLARATION} isDevMode()\n  ? []\n  : [];`],
  ])(
    'given meta reducers chosen with isDevMode %s, when the first search is added, then the search state is synced',
    async (_layout, declaration) => {
      const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
      await presetGenerator(tree, { name: 'example', flavor: 'ngrx' });
      await featureGenerator(tree, {
        name: 'books',
        resource: 'Book',
        customizeNamingForAPI: false,
        existStrategy: 'skip',
      });
      const path = 'src/app/app.reducers.ts';
      const released = `import { isDevMode } from '@angular/core';\n${tree
        .read(path, 'utf8')
        ?.replace(`${DECLARATION} []`, declaration)}`;
      expect(released).toContain(declaration);
      tree.write(path, released);

      await searchGenerator(tree, {
        ...bookOptions,
        existStrategy: 'skip',
        searchRequestName: 'SearchBooksRequest',
        searchResponseName: 'SearchBooksResponse',
      });

      const reducers = tree.read(path, 'utf8');
      expect(reducers).toContain('function localStorageSyncReducer(');
      expect(reducers).toMatch(
        /metaReducers: MetaReducer<State>\[\] = \[\s*localStorageSyncReducer,?\s*\]/
      );
      expect(reducers).not.toContain('isDevMode');
    },
    300000
  );
});
