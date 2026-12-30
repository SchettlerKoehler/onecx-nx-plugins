import { parseSpec, SpecMode, SpecWorkspace } from './index';

export const ANGULAR: SpecMode = { mode: 'existing-app', family: 'angular' };
export const REACT: SpecMode = { mode: 'existing-app', family: 'react' };

export function errorsOf(content: string, options: SpecMode): string {
  try {
    parseSpec(content, 'onecx.yaml', options);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('The spec was accepted.');
}

export const spec = (features: string) => `version: 1\nfeatures:\n${features}`;
export const feature = (name: string, pages: string) =>
  `  - name: ${name}\n    pages: [${pages}]\n`;

/** An existing app: the given files and, implicitly, their folders. */
export function workspace(
  files: Record<string, string>,
  dependencies: Record<string, string> = { '@ngrx/store': '1', react: '1' }
): SpecWorkspace {
  const all: Record<string, string> = {
    'package.json': JSON.stringify({ dependencies }),
    ...files,
  };
  const below = (path: string) =>
    Object.keys(all).filter((file) => file.startsWith(`${path}/`));
  return {
    exists: (path) => path in all || below(path).length > 0,
    read: (path) => all[path] ?? null,
    children: (path) => below(path),
  };
}
