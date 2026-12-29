import * as ts from 'typescript';

/** Counts unaliased RowListGridData imports in the generated component. */
export function countRowListGridDataImports(
  path: string,
  content: string
): number {
  const source = ts.createSourceFile(path, content, ts.ScriptTarget.Latest);
  return source.statements
    .filter(ts.isImportDeclaration)
    .filter(
      (node) =>
        ts.isStringLiteral(node.moduleSpecifier) &&
        node.moduleSpecifier.text === '@onecx/angular-accelerator'
    )
    .flatMap((node) => {
      const bindings = node.importClause?.namedBindings;
      return bindings && ts.isNamedImports(bindings)
        ? [...bindings.elements]
        : [];
    })
    .filter((element) => element.name.text === 'RowListGridData').length;
}
