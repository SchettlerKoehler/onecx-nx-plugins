import * as ts from 'typescript';

/** Rules of the shipped AGENTS.md that can be checked on a generated file. */
export function guidanceViolations(path: string, content: string): string[] {
  if (path.includes('/shared/generated/') || path.endsWith('polyfills.ts')) {
    return [];
  }
  const file = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true);
  const found = /eslint-(disable)|@ts-(ignore|expect-error)/.test(content)
    ? ['suppression comment']
    : [];
  visit(file, 'outside');
  return [...new Set(found)].map((violation) => `${path}: ${violation}`);

  function visit(node: ts.Node, scope: 'test' | 'outside'): void {
    found.push(...nodeViolations(node));
    if (scope === 'test' && isBranch(node)) found.push('conditional or loop in a test');
    const title = testTitle(node);
    if (title !== undefined && !/^given .+, when .+, then .+/.test(title)) {
      found.push(`test name "${title}"`);
    }
    const entersTest = title !== undefined || isEach(node);
    ts.forEachChild(node, (child) =>
      visit(child, entersTest ? 'test' : scope)
    );
  }
}

function nodeViolations(node: ts.Node): string[] {
  if (ts.isAsExpression(node) && node.type.kind === ts.SyntaxKind.AnyKeyword) {
    return ['as any'];
  }
  if (ts.isFunctionLike(node) && node.parameters.length > 3) {
    const isConstructor = ts.isConstructorDeclaration(node);
    return isConstructor ? [] : ['more than 3 parameters'];
  }
  if (spiesOnUnit(node)) return [`spy on the unit under test`];
  return isForEachOfTests(node) ? ['tests declared in a loop'] : [];
}

/** `vi.spyOn(component, ...)` or `vi.spyOn(context.effects, ...)`, also with `jest`. */
function spiesOnUnit(node: ts.Node): boolean {
  if (!ts.isCallExpression(node)) return false;
  if (!/^(vi|jest)\.spyOn$/.test(node.expression.getText())) return false;
  return /^(\w+\.)?(component|effects)$/.test(node.arguments[0].getText());
}

function isForEachOfTests(node: ts.Node): boolean {
  return (
    ts.isCallExpression(node) &&
    node.expression.getText().endsWith('.forEach') &&
    /\bit\(/.test(node.arguments[0]?.getText() ?? '')
  );
}

function isBranch(node: ts.Node): boolean {
  return (
    ts.isIfStatement(node) ||
    ts.isConditionalExpression(node) ||
    ts.isSwitchStatement(node) ||
    ts.isForStatement(node) ||
    ts.isForOfStatement(node) ||
    ts.isForInStatement(node) ||
    ts.isWhileStatement(node)
  );
}

function isEach(node: ts.Node): boolean {
  return (
    ts.isCallExpression(node) &&
    /^(it|test)\.each\b/.test(node.expression.getText())
  );
}

/** Title of an `it`, `test` or `it.each(...)` call. */
function testTitle(node: ts.Node): string | undefined {
  if (!ts.isCallExpression(node)) return undefined;
  const callee = node.expression.getText();
  if (!/^(it|test)(\.each\([\s\S]*\))?$/.test(callee)) return undefined;
  const [title] = node.arguments;
  return title && ts.isStringLiteralLike(title)
    ? title.text
    : title?.getText() ?? '';
}
