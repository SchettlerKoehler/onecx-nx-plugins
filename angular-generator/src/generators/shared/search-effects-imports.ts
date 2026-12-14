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
  const imported = new Set(
    source.statements.flatMap((statement) =>
      valueImports(statement, required.module)
    )
  );
  const missing = required.symbols.filter((symbol) => !imported.has(symbol));
  return missing.length
    ? `import { ${missing.join(', ')} } from '${required.module}';\n`
    : '';
}

function valueImports(statement: ts.Statement, module: string): string[] {
  if (
    !ts.isImportDeclaration(statement) ||
    !ts.isStringLiteral(statement.moduleSpecifier) ||
    statement.moduleSpecifier.text !== module ||
    statement.importClause?.isTypeOnly
  )
    return [];
  const bindings = statement.importClause?.namedBindings;
  return bindings && ts.isNamedImports(bindings)
    ? bindings.elements
        .filter((element) => !element.isTypeOnly)
        .map((element) => element.name.text)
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
