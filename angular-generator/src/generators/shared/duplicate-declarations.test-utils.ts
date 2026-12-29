import { Tree, visitNotIgnoredFiles } from '@nx/devkit';
import * as ts from 'typescript';

/** Lists every name or template binding a generated search page declares twice. */
export function duplicatedDeclarations(tree: Tree): string[] {
  const found: string[] = [];
  visitNotIgnoredFiles(tree, 'src/app/books', (path) => {
    const content = tree.read(path, 'utf8') ?? '';
    const names = declarationsOf(path, content);
    found.push(...repeated(names).map((name) => `${path}: ${name}`));
  });
  return found;
}

function declarationsOf(path: string, content: string): string[] {
  if (path.endsWith('.html')) return htmlBindings(content);
  if (!path.endsWith('.ts')) return [];
  const names: string[] = [];
  collect(ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true));
  return names;

  function collect(node: ts.Node): void {
    names.push(...declaredBy(node));
    ts.forEachChild(node, collect);
  }
}

function declaredBy(node: ts.Node): string[] {
  if (ts.isImportSpecifier(node)) return [`import ${node.name.text}`];
  if (ts.isClassDeclaration(node)) {
    return node.members.flatMap((member) =>
      member.name ? [`member ${member.name.getText()}`] : []
    );
  }
  if (ts.isObjectLiteralExpression(node)) {
    return repeated(
      node.properties.flatMap((property) =>
        property.name ? [property.name.getText()] : []
      )
    ).flatMap((name) => [`key ${name}`, `key ${name}`]);
  }
  if (isLabelKey(node)) return [`action ${node.initializer.getText()}`];
  return describeTitle(node);
}

function isLabelKey(node: ts.Node): node is ts.PropertyAssignment {
  return ts.isPropertyAssignment(node) && node.name.getText() === 'labelKey';
}

/** Titles of top-level suites and tests, which must be unique within a file. */
function describeTitle(node: ts.Node): string[] {
  const isCall =
    ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    ['describe', 'it'].includes(node.expression.text);
  if (!isCall || !ts.isSourceFile(node.parent.parent)) return [];
  return [`test ${node.arguments[0].getText()}`];
}

function htmlBindings(content: string): string[] {
  return content.match(/\((viewItem|editItem|deleteItem)\)=/g) ?? [];
}

function repeated(names: string[]): string[] {
  return [...new Set(names.filter((name, i) => names.indexOf(name) !== i))];
}
