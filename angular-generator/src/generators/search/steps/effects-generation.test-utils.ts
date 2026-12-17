import { createTree } from '@nx/devkit/testing';
import { readFileSync } from 'fs';
import { join } from 'path';
import * as ts from 'typescript';
import { SearchEffectsStep as DetailsStep } from '../../details/steps/search-effects.step';
import { SearchActionsStep as DetailsActionsStep } from '../../details/steps/search-actions.step';
import { SearchEffectsStep as CreateUpdateStep } from '../../create-update/steps/search-effects.step';
import { SearchActionsStep as CreateUpdateActionsStep } from '../../create-update/steps/search-actions.step';
import { SearchEffectsStep as DeleteStep } from '../../delete/steps/search-effects.step';
import { SearchActionsStep as DeleteActionsStep } from '../../delete/steps/search-actions.step';

const ejs = require('ejs');
export const options = {
  featureName: 'Books',
  featureFileName: 'books',
  resource: 'Book',
  resourceFileName: 'book',
  resourceClassName: 'Book',
  resourcePropertyName: 'book',
  resourceConstantName: 'BOOK',
  serviceName: 'BookAPIService',
  customizeNamingForAPI: false,
  createRequestName: 'CreateBookRequest',
  createResponseName: 'CreateBookResponse',
  updateRequestName: 'UpdateBookRequest',
  updateResponseName: 'UpdateBookResponse',
  createRequestPropertyName: 'createBookRequest',
  createResponsePropertyName: 'createBookResponse',
  updateRequestPropertyName: 'updateBookRequest',
  updateResponsePropertyName: 'updateBookResponse',
  searchRequestName: 'SearchBookRequest',
  searchResponseName: 'SearchBookResponse',
  existStrategy: 'skip' as const,
};
export const effectsPath =
  'src/app/books/pages/book-search/book-search.effects.ts';
export const navigationPath =
  'src/app/books/pages/book-search/book-search.navigation.ts';
export const actionsPath =
  'src/app/books/pages/book-search/book-search.actions.ts';
export type StepName = 'details' | 'create' | 'delete';

/** Renders a generated search action or navigation template. */
export function renderSearchTemplate(name: 'actions' | 'navigation') {
  const file = join(
    __dirname,
    `../files/ngrx/src/app/__featureFileName__/pages/__resourceFileName__-search/__resourceFileName__-search.${name}.ts.template`
  );
  return ejs.render(readFileSync(file, 'utf8'), options);
}

/** Renders a generated effects template. */
export function renderEffects(generator: 'search' | 'details', extra = {}) {
  const file = join(
    __dirname,
    `../../${generator}/files/ngrx/src/app/__featureFileName__/pages/__resourceFileName__-${generator}/__resourceFileName__-${generator}.effects.ts.template`
  );
  return ejs.render(readFileSync(file, 'utf8'), { ...options, ...extra });
}

/** Renders the generated details actions template. */
export function renderDetailsActions(extra: object) {
  const file = join(
    __dirname,
    '../../details/files/ngrx/src/app/__featureFileName__/pages/__resourceFileName__-details/__resourceFileName__-details.actions.ts.template'
  );
  return ejs.render(readFileSync(file, 'utf8'), { ...options, ...extra });
}

/** Applies the requested action and effects generation steps in order. */
export function generateNavigation(order: StepName[]) {
  const tree = createTree();
  tree.write(effectsPath, renderEffects('search'));
  tree.write(navigationPath, renderSearchTemplate('navigation'));
  tree.write(actionsPath, renderSearchTemplate('actions'));
  const steps = {
    details: [new DetailsActionsStep(), new DetailsStep()],
    create: [new CreateUpdateActionsStep(), new CreateUpdateStep()],
    delete: [new DeleteActionsStep(), new DeleteStep()],
  };
  for (const name of order) {
    for (const step of steps[name]) step.process(tree, options);
  }
  return {
    effects: tree.read(effectsPath, 'utf8'),
    navigation: tree.read(navigationPath, 'utf8'),
    actions: tree.read(actionsPath, 'utf8'),
  };
}

/** Checks syntax and ensures named imports do not collide. */
export function expectValidTypescript(source: string) {
  const result = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  });
  expect(result.diagnostics).toEqual([]);
  const file = ts.createSourceFile(
    'effects.ts',
    source,
    ts.ScriptTarget.Latest,
    true
  );
  const importedNames: string[] = [];
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement)) {
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        importedNames.push(
          ...bindings.elements.map((element) => element.name.text)
        );
      }
    }
  }
  expect(importedNames.length).toBe(new Set(importedNames).size);
}

/** Returns the names bound by named import statements for a symbol. */
export function importedNames(source: string, symbol: string): string[] {
  const file = ts.createSourceFile(
    'effects.ts',
    source,
    ts.ScriptTarget.Latest,
    true
  );
  const bound: string[] = [];
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    const named = statement.importClause?.namedBindings;
    if (!named || !ts.isNamedImports(named)) continue;
    bound.push(
      ...named.elements
        .filter((element) => element.name.text === symbol)
        .map((element) => element.name.text)
    );
  }
  return bound;
}

/** Checks generated action event names are present and unique. */
export function expectUniqueActionEvents(actions: string) {
  const target = ts.ScriptTarget.Latest;
  const file = ts.createSourceFile(actionsPath, actions, target, true);
  const eventNames: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText(file) === 'events' &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      eventNames.push(
        ...node.initializer.properties
          .filter(ts.isPropertyAssignment)
          .map((property) => property.name.getText(file))
      );
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  expect(eventNames.length).toBeGreaterThan(0);
  expect(eventNames.length).toBe(new Set(eventNames).size);
}
