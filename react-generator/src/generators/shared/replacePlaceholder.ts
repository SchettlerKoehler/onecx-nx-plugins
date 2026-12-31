import { Tree } from '@nx/devkit';
import { tsquery } from '@phenomnomnominal/tsquery';
import { Node, ScriptKind } from 'typescript';
import { GeneratorStepError } from './generator.utils';
import { addRouteTest } from './route-test';

const featurePlaceholderRegex =
  /<div>\s*[^<]*feature - add pages using search generator or other generators\s*<\/div>/;

/** Whether a feature barrel still shows the placeholder of `react-feature`. */
export function hasFeaturePlaceholder(content: string): boolean {
  return featurePlaceholderRegex.test(content);
}

/** Fails the step if the route could not be added to the router. */
export function assertRouteRegistered(tree: Tree, routePath: string): void {
  const router = tree.read('src/router.tsx', 'utf8') ?? '';
  if (!router.includes(`path: \`\${href}/${routePath}\``)) {
    throw new GeneratorStepError(
      `Could not insert the route into src/router.tsx. Please add path \`\${href}/${routePath}\` manually.`
    );
  }
}

/** The routes array: returned by a `useMemo` or assigned to `routes`. */
function findRouteArray(ast: Node): Node | undefined {
  const memoized = tsquery(
    ast,
    'CallExpression:has(Identifier[name="useMemo"]) ReturnStatement > ArrayLiteralExpression'
  );
  return (
    memoized[memoized.length - 1] ??
    tsquery(
      ast,
      'VariableDeclaration[name.name="routes"] > ArrayLiteralExpression'
    )[0]
  );
}

/** The page to show and how the file imports it. */
interface Page {
  component: string;
  importLine: string;
}

interface Route extends Page {
  path: string;
}

interface Failure {
  content: string;
  goal: string;
  problem: string;
}

function withImport(content: string, importLine: string): string {
  return content.includes(importLine) ? content : `${importLine}\n${content}`;
}

/** Keeps the content and puts a request to finish the change by hand on top. */
function annotateFailure(tree: Tree, path: string, failure: Failure): void {
  const comment = `// Generator Failure occurred!\n// The goal of the generation was to: ${failure.goal}\n//\n// ${failure.problem}\n//\n// Please perform the replacement manually.\n`;
  tree.write(path, `${comment}\n${failure.content}`);
}

/** Shows the page in place of the placeholder of a feature barrel. */
export function replaceFeaturePlaceholder(
  tree: Tree,
  indexFilePath: string,
  page: Page
): void {
  const content = withImport(tree.read(indexFilePath, 'utf8'), page.importLine);
  tree.write(
    indexFilePath,
    content.replace(featurePlaceholderRegex, `<${page.component} />`)
  );
}

/** Replaces `find`, or annotates the file if there is nothing to replace. */
export function replaceOrAnnotate(
  tree: Tree,
  path: string,
  change: { find: string | RegExp; replaceWith: string; goal: string }
): void {
  const content = tree.read(path, 'utf8');
  const updated = content.replace(change.find, change.replaceWith);
  if (updated === content) {
    const problem = 'Could not find expected pattern for replacement.';
    annotateFailure(tree, path, { content, goal: change.goal, problem });
    return;
  }
  tree.write(path, updated);
}

function appendRoute(content: string, routes: Node, route: Route): string {
  const entry = `    {\n      path: \`\${href}/${route.path}\`,\n      element: <${route.component} />,\n      handle: {},\n    }`;
  const closingBracket = content.lastIndexOf(']', routes.getEnd());
  const before = content.substring(0, closingBracket);
  const separator = /[,[]\s*$/.test(before) ? '\n' : ',\n';
  return `${before}${separator}${entry}${content.substring(closingBracket)}`;
}

function isRegistered(routes: Node, route: Route): boolean {
  const text = routes.getText();
  return (
    text.includes(`path: \`\${href}/${route.path}\``) ||
    text.includes(`element: <${route.component} />`)
  );
}

/**
 * Registers a page in the routes of the router, unless the router already has
 * its path or element. Does nothing without a router.
 */
export function addRoute(tree: Tree, routerPath: string, route: Route): void {
  const current = tree.read(routerPath, 'utf8');
  if (!current) {
    return;
  }

  const content = withImport(current, route.importLine);
  const ast = tsquery.ast(content, routerPath, ScriptKind.TSX);
  const routes = findRouteArray(ast);
  if (!routes) {
    const goal = `Add route for ${route.component}`;
    const problem = 'Could not find the route array.';
    annotateFailure(tree, routerPath, { content, goal, problem });
    return;
  }

  if (isRegistered(routes, route)) {
    tree.write(routerPath, content);
    return;
  }
  tree.write(routerPath, appendRoute(content, routes, route));
  addRouteTest(tree, content, route);
}
