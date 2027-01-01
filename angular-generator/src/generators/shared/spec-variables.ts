import { Tree } from '@nx/devkit';

const MARKER = '// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>';

/**
 * Declares variables that appended tests read from the spec's setup context.
 * Variables the spec already declares are left alone.
 *
 * @param variables context property by variable name
 */
export function ensureSpecVariables(
  tree: Tree,
  path: string,
  variables: Record<string, string>
): void {
  const source = tree.read(path, 'utf8') as string;
  const declarations = Object.entries(variables)
    .filter(([name]) => !new RegExp(`\\blet ${name}\\b`).test(source))
    .map(
      ([name, property]) =>
        `let ${name}: (typeof context)['${property}'];\nbeforeEach(() => { ${name} = context.${property}; });\n`
    )
    .join('');
  tree.write(
    path,
    source.replace(MARKER, () => `${declarations}${MARKER}`)
  );
}
