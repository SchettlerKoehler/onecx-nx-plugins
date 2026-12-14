/** @jest-environment node */
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import createUpdateGenerator from '../../create-update/generator';
import deleteGenerator from '../../delete/generator';
import featureGenerator from '../../feature/generator';
import searchGenerator from '../generator';
import { bookOptions } from '../../shared/book-workflow.test-utils';
import { effectsPath, renderEffects } from './effects-generation.test-utils';
import {
  effectsDiagnostics,
  generateCleanedEffects,
  generateEffects,
  organizeImports,
} from './effects-imports.test-utils';

describe('search effects after import cleanup', () => {
  it('given cleaned search imports, when create/update is generated, then effects type-check', () => {
    const effects = generateCleanedEffects(['create']);
    expect(effectsDiagnostics(effects)).toEqual([]);
  });

  it('given cleaned search imports, when delete is generated, then effects type-check', () => {
    const effects = generateCleanedEffects(['delete']);
    expect(effectsDiagnostics(effects)).toEqual([]);
  });

  it('given cleaned search imports, when create/update then delete are generated, then effects type-check', () => {
    const effects = generateCleanedEffects(['create', 'delete']);
    expect(effectsDiagnostics(effects)).toEqual([]);
  });
});

describe('search effects with existing imports', () => {
  it('given cleaned search imports, when delete then create/update are generated, then effects type-check', () => {
    const effects = generateCleanedEffects(['delete', 'create']);
    expect(effectsDiagnostics(effects)).toEqual([]);
  });

  it('given existing operator imports, when delete is generated, then effects type-check without duplicates', () => {
    const source = `import { filter, mergeMap } from 'rxjs';\n${renderEffects(
      'search'
    )}`;
    const effects = generateEffects(source, ['delete']);
    expect(effectsDiagnostics(effects)).toEqual([]);
  });

  it('given aliased and type-only imports, when delete is generated, then effects type-check', () => {
    const source = `import type { Book as RxBook } from 'rxjs';
      import { type Book as RxBook2, mergeMap as renamedMergeMap } from 'rxjs';
      ${renderEffects('search')}`;
    const effects = generateEffects(source, ['delete']);
    expect(effectsDiagnostics(effects)).toEqual([]);
  });
});

it('given a generated search, when imports are cleaned before mutation generators, then effects type-check', async () => {
  const argv = process.argv;
  process.argv = [...argv, '--non-interactive', '--resource', 'Book'];
  try {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    tree.write(
      'package.json',
      JSON.stringify({ dependencies: { '@ngrx/store': '1' } })
    );
    tree.write('src/app/app-routing.module.ts', 'const routes: Routes = [];');
    await featureGenerator(tree, {
      name: 'books',
      resource: 'Book',
      customizeNamingForAPI: false,
    });
    await searchGenerator(tree, {
      ...bookOptions,
      searchRequestName: 'SearchBookRequest',
      searchResponseName: 'SearchBookResponse',
    });
    const search = tree.read(effectsPath, 'utf8');
    if (search === null)
      throw new Error(`Missing generated effects: ${effectsPath}`);
    tree.write(effectsPath, organizeImports(search));
    await createUpdateGenerator(tree, {
      ...bookOptions,
      createRequestName: 'CreateBookRequest',
      createResponseName: 'CreateBookResponse',
    });
    await deleteGenerator(tree, bookOptions);
    const effects = tree.read(effectsPath, 'utf8');
    if (effects === null)
      throw new Error(`Missing generated effects: ${effectsPath}`);
    expect(effects).toContain('refreshSearchAfterCreateUpdate$');
    expect(effects).toContain('refreshSearchAfterDelete$');
    expect(effectsDiagnostics(effects)).toEqual([]);
  } finally {
    process.argv = argv;
  }
}, 60000);
