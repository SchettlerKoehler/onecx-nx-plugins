import { Tree } from '@nx/devkit';
import * as ts from 'typescript';

export function readTreeFile(tree: Tree, path: string): string {
  const content = tree.read(path, 'utf8');
  if (content === null) throw new Error(`Missing ${path}`);
  return content;
}

export function assertNoGeneratorDirectives(source: string): void {
  assertNoSuppressionComments(source);
  const parsed = ts.createSourceFile(
    'generated.ts',
    source,
    ts.ScriptTarget.Latest
  );
  assertNoAnyAssertions(parsed);
}

function assertNoSuppressionComments(source: string): void {
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    false,
    undefined,
    source
  );
  let token = scanner.scan();
  while (token !== ts.SyntaxKind.EndOfFileToken) {
    if (isComment(token)) {
      assertNoSuppressionDirective(
        scanner
          .getTokenText()
          .replace(/^\/\*+|\/\*+$|^\/\/+/, '')
          .trim()
      );
    }
    token = scanner.scan();
  }
}

export function assertValidTypeScript(source: string): void {
  expect(
    ts.transpileModule(source, { reportDiagnostics: true }).diagnostics
  ).toEqual([]);
}

export function getNamedImportNames(source: string, path: string): string[] {
  const parsed = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
  return parsed.statements.filter(ts.isImportDeclaration).flatMap((node) => {
    const bindings = node.importClause?.namedBindings;
    return bindings && ts.isNamedImports(bindings)
      ? bindings.elements.map((element) => element.name.text)
      : [];
  });
}

export function expectImportedOnce(
  importedNames: string[],
  names: string[]
): void {
  for (const name of names) {
    expect(importedNames.filter((item) => item === name)).toHaveLength(1);
  }
}

function isComment(token: ts.SyntaxKind): boolean {
  return (
    token === ts.SyntaxKind.SingleLineCommentTrivia ||
    token === ts.SyntaxKind.MultiLineCommentTrivia
  );
}

function assertNoSuppressionDirective(comment: string): void {
  const directive = comment.replace(/^@/, '').split(/[-\s]+/);
  const isTypeScriptSuppression =
    directive[0] === 'ts' &&
    (directive[1] === 'ignore' ||
      (directive[1] === 'expect' && directive[2] === 'error'));
  expect(comment.startsWith('eslint')).toBe(false);
  expect(isTypeScriptSuppression).toBe(false);
}

function assertNoAnyAssertions(source: ts.SourceFile): void {
  let foundAnyAssertion = false;
  const visit = (node: ts.Node): void => {
    if (
      ts.isAsExpression(node) &&
      node.type.kind === ts.SyntaxKind.AnyKeyword
    ) {
      foundAnyAssertion = true;
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  expect(foundAnyAssertion).toBe(false);
}
