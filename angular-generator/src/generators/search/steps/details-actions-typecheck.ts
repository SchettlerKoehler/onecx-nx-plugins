import { join } from 'path';
import * as ts from 'typescript';

type FileMap = Record<string, string>;
type GetSourceFileArgs = Parameters<ts.CompilerHost['getSourceFile']>;

function actionReferences(effects: string) {
  const file = ts.createSourceFile(
    'effects.ts',
    effects,
    ts.ScriptTarget.Latest,
    true
  );
  const references = new Set<string>();
  const visit = (node: ts.Node) => {
    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'bookDetailsActions'
    ) {
      references.add(node.name.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return [...references];
}

function typecheckFiles(effects: string, actions: string, root: string) {
  return {
    [join(root, 'actions.ts')]: actions,
    [join(
      root,
      'check.ts'
    )]: `import { bookDetailsActions } from './actions';\n${actionReferences(
      effects
    )
      .map((name) => `bookDetailsActions.${name};`)
      .join('\n')}`,
    [join(root, 'store.d.ts')]: `
      type CamelCase<S extends string> = S extends \`\${infer F} \${infer R}\`
        ? \`\${Lowercase<F>}\${Capitalize<CamelCase<R>>}\` : Lowercase<S>;
      export function createActionGroup<E extends Record<string, unknown>>(config: { source: string; events: E }):
        { [K in keyof E as K extends string ? CamelCase<K> : never]: E[K] };
      export function emptyProps(): () => unknown;
      export function props<T>(): (value: T) => unknown;
    `,
    [join(root, 'generated.d.ts')]: 'export interface Book { id: string }',
  };
}

function createHost(options: ts.CompilerOptions, files: FileMap, root: string) {
  const host = ts.createCompilerHost(options);
  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (...args: GetSourceFileArgs) => {
    const [name, languageVersion] = args;
    return files[name] !== undefined
      ? ts.createSourceFile(name, files[name], languageVersion, true)
      : getSourceFile(...args);
  };
  const modulePaths: Record<string, string> = {
    './actions': join(root, 'actions.ts'),
    '@ngrx/store': join(root, 'store.d.ts'),
    'src/app/shared/generated': join(root, 'generated.d.ts'),
  };
  host.resolveModuleNames = (names) =>
    names.map((name) =>
      modulePaths[name] ? { resolvedFileName: modulePaths[name] } : undefined
    );
  return host;
}

/** Checks generated effects reference action names exposed by generated actions. */
export function expectDetailsActionReferencesToTypeCheck(
  effects: string,
  actions: string
) {
  const root = join(process.cwd(), '__virtual_details_effects__');
  const files = typecheckFiles(effects, actions, root);
  const options: ts.CompilerOptions = {
    noEmit: true,
    strict: true,
    skipLibCheck: true,
    types: [],
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  };
  const host = createHost(options, files, root);
  const program = ts.createProgram([join(root, 'check.ts')], options, host);
  expect(
    ts
      .getPreEmitDiagnostics(program)
      .map((diagnostic) =>
        ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
      )
  ).toEqual([]);
}
