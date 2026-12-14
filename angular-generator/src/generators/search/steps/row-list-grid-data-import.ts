import { Tree } from '@nx/devkit';
import * as ts from 'typescript';

function importsRowListGridData(source: ts.SourceFile): boolean {
  return source.statements.some((statement) => {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== '@onecx/angular-accelerator'
    ) {
      return false;
    }
    const bindings = statement.importClause?.namedBindings;
    return (
      bindings !== undefined &&
      ts.isNamedImports(bindings) &&
      bindings.elements.some(
        (element) =>
          element.name.text === 'RowListGridData' &&
          (!element.propertyName ||
            element.propertyName.text === 'RowListGridData')
      )
    );
  });
}

export function ensureRowListGridDataImport(
  tree: Tree,
  filePath: string
): void {
  const content = tree.read(filePath, 'utf8');
  if (content === null) {
    throw new Error(`File not found: ${filePath}`);
  }

  const source = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest);
  if (!importsRowListGridData(source)) {
    tree.write(
      filePath,
      `import { RowListGridData } from '@onecx/angular-accelerator';\n${content}`
    );
  }
}
