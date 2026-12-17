import * as ts from 'typescript';

interface RequiredImport {
  module: string;
  symbols: string[];
}

const mutationOperators = ['catchError', 'map', 'mergeMap', 'of', 'switchMap'];

function missingImport(
  source: ts.SourceFile,
  required: RequiredImport
): string {
  const imported = suppliedSymbols(source, required.module);
  const missing = required.symbols.filter((symbol) => !imported.has(symbol));
  return missing.length
    ? `import { ${missing.join(', ')} } from '${required.module}';\n`
    : '';
}

/** Collects every symbol a module already provides, type-only and aliased included. */
export function suppliedSymbols(
  source: ts.SourceFile,
  module: string
): Set<string> {
  const supplied = new Set<string>();
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement) && importsFrom(statement, module)) {
      for (const name of namedImports(statement)) supplied.add(name);
    }
  }
  return supplied;
}

function importsFrom(
  statement: ts.ImportDeclaration,
  module: string
): boolean {
  return (
    ts.isStringLiteral(statement.moduleSpecifier) &&
    statement.moduleSpecifier.text === module
  );
}

function namedImports(statement: ts.ImportDeclaration): string[] {
  const bindings = statement.importClause?.namedBindings;
  return bindings && ts.isNamedImports(bindings)
    ? bindings.elements.map((element) => element.name.text)
    : [];
}

/** Returns the imports needed by generated search mutation effects. */
export function missingSearchEffectsImports(
  content: string,
  resource: {
    resourceFileName: string;
    resourcePropertyName: string;
  },
  extraOperators: string[] = []
): string {
  const source = ts.createSourceFile(
    'effects.ts',
    content,
    ts.ScriptTarget.Latest,
    true
  );
  const required: RequiredImport[] = [
    { module: '@ngrx/effects', symbols: ['ofType', 'createEffect'] },
    { module: '@ngrx/operators', symbols: ['concatLatestFrom'] },
    { module: 'rxjs', symbols: [...mutationOperators, ...extraOperators] },
    {
      module: `./${resource.resourceFileName}-search.selectors`,
      symbols: [`${resource.resourcePropertyName}SearchSelectors`],
    },
  ];
  return required.map((entry) => missingImport(source, entry)).join('');
}
