import { Tree } from '@nx/devkit';
import * as ts from 'typescript';

export interface SpecImportDetails {
  symbol: string;
  module: string;
}

function matchesSpecImport(
  statement: ts.Statement,
  importDetails: SpecImportDetails
): boolean {
  if (
    !ts.isImportDeclaration(statement) ||
    !ts.isStringLiteral(statement.moduleSpecifier) ||
    statement.moduleSpecifier.text !== importDetails.module
  )
    return false;
  const bindings = statement.importClause?.namedBindings;
  return (
    !!bindings &&
    ts.isNamedImports(bindings) &&
    bindings.elements.some(
      (element) => element.name.text === importDetails.symbol
    )
  );
}

export function ensureSpecImport(
  tree: Tree,
  path: string,
  importDetails: SpecImportDetails
): void {
  const source = tree.read(path, 'utf8');
  if (source === null) throw new Error(`Missing spec: ${path}`);
  const parsed = ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true
  );
  const imported = parsed.statements.some((statement) =>
    matchesSpecImport(statement, importDetails)
  );
  if (!imported) {
    tree.write(
      path,
      `import { ${importDetails.symbol} } from '${importDetails.module}';\n${source}`
    );
  }
}
