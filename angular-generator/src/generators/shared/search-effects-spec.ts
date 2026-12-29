import { names, Tree } from '@nx/devkit';
import * as ts from 'typescript';

interface SearchEffectSuiteContext {
  tree: Tree;
  directory: string;
  resourceFileName: string;
  resourcePropertyName: string;
  source: string;
  parsed: ts.SourceFile;
  extraImports: string;
}

interface SearchEffectSuite {
  label: string;
  callback: ts.ArrowFunction;
}

interface WriteSearchEffectSuitesOptions {
  featureName: string;
  resource: string;
  source: string;
  extraImports?: string;
}

export function writeSearchEffectSuites(
  tree: Tree,
  options: WriteSearchEffectSuitesOptions
): void {
  const context = createSearchEffectSuiteContext(tree, options);
  for (const statement of context.parsed.statements) {
    writeEffectSuite(context, statement);
  }
}

function createSearchEffectSuiteContext(
  tree: Tree,
  options: WriteSearchEffectSuitesOptions
): SearchEffectSuiteContext {
  const { featureName, resource, source, extraImports = '' } = options;
  const featureFileName = names(featureName).fileName;
  const resourceFileName = names(resource).fileName;
  return {
    tree,
    directory: `src/app/${featureFileName}/pages/${resourceFileName}-search`,
    resourceFileName,
    resourcePropertyName: names(resource).propertyName,
    source,
    parsed: ts.createSourceFile(
      'extension.ts',
      source,
      ts.ScriptTarget.Latest,
      true
    ),
    extraImports,
  };
}

function writeEffectSuite(
  context: SearchEffectSuiteContext,
  statement: ts.Statement
): void {
  const { label, callback } = readEffectSuite(statement);
  const name = names(label.replace(/\$/g, '')).fileName;
  const path = `${context.directory}/${context.resourceFileName}-search.effects-${name}.spec.ts`;
  if (context.tree.exists(path)) return;
  context.tree.write(path, createEffectSuiteSource(context, callback));
}

function readEffectSuite(statement: ts.Statement): SearchEffectSuite {
  if (
    !ts.isExpressionStatement(statement) ||
    !ts.isCallExpression(statement.expression)
  ) {
    throw new Error('Expected an effect test suite');
  }
  const call = statement.expression;
  const [label, callback] = call.arguments;
  if (
    !ts.isIdentifier(call.expression) ||
    call.expression.text !== 'describe' ||
    !label ||
    !ts.isStringLiteral(label) ||
    !callback ||
    !ts.isArrowFunction(callback) ||
    !ts.isBlock(callback.body)
  ) {
    throw new Error('Expected a named effect test suite');
  }
  return { label: label.text, callback };
}

function createEffectSuiteSource(
  context: SearchEffectSuiteContext,
  callback: ts.ArrowFunction
): string {
  const identifiers = getIdentifiers(callback.body);
  const mocks = getEffectMocks(identifiers, context.resourcePropertyName);
  const rxjs = ['of', 'throwError'].filter((name) => identifiers.has(name));
  const body = context.source.slice(
    callback.body.getStart(context.parsed) + 1,
    callback.body.end - 1
  );
  return `${rxjs.length ? `import { ${rxjs.join(', ')} } from 'rxjs';` : ''}
${identifiers.has('take') ? "import { take } from 'rxjs/operators';" : ''}
${getUsedImports(context.extraImports, identifiers)}
import { ${context.resourcePropertyName}SearchActions } from './${context.resourceFileName}-search.actions';
${getSelectorImport(context, identifiers)}
import { initializeSearchEffects, ${mocks.join(
    ', '
  )} } from './${context.resourceFileName}-search.effects-test-setup';
beforeEach(initializeSearchEffects);
${body}
`;
}

/** Keeps the single-symbol import lines whose symbol the suite reads. */
function getUsedImports(imports: string, identifiers: Set<string>): string {
  return imports
    .split('\n')
    .filter((line) => identifiers.has(/\{ (\w+) \}/.exec(line)?.[1] ?? ''))
    .join('\n');
}

function getSelectorImport(
  context: SearchEffectSuiteContext,
  identifiers: Set<string>
): string {
  if (!identifiers.has(`${context.resourcePropertyName}SearchSelectors`)) {
    return '';
  }
  return `import { ${context.resourcePropertyName}SearchSelectors } from './${context.resourceFileName}-search.selectors';`;
}

function getIdentifiers(node: ts.Node): Set<string> {
  const identifiers = new Set<string>();
  const collect = (child: ts.Node): void => {
    if (ts.isIdentifier(child)) identifiers.add(child.text);
    ts.forEachChild(child, collect);
  };
  collect(node);
  return identifiers;
}

function getEffectMocks(
  identifiers: Set<string>,
  resourcePropertyName: string
): string[] {
  return [
    ['actions$', 'actions$'],
    ['effects', 'effects'],
    ['store', 'store'],
    ['router', 'router'],
    [
      `${resourcePropertyName}Service`,
      `service as ${resourcePropertyName}Service`,
    ],
    ['portalDialogService', 'dialog as portalDialogService'],
    ['messageService', 'message as messageService'],
  ]
    .filter(([used]) => identifiers.has(used))
    .map(([, imported]) => imported);
}
