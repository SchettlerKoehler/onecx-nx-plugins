import { Tree, names } from '@nx/devkit';
import { safeReplace } from '@onecx/generator-utils';

export interface FeatureStateMember {
  featureName: string;
  /** Member declaration, such as `search: BookSearchState;`. */
  member: string;
  importLine: string;
}

/** Adds a member to the feature state, whether it is still empty or not. */
export function addFeatureStateMember(
  tree: Tree,
  change: FeatureStateMember
): void {
  const { fileName, className } = names(change.featureName);
  const path = `src/app/${fileName}/${fileName}.state.ts`;
  const state = `${className}State`;
  // Also matches the suppressed empty interface of earlier generator versions.
  const emptyState = new RegExp(
    `(/\\* eslint-[a-z]+[^*]*\\*/\\s*)*export (type ${state} = Record<never, never>;?|interface ${state} \\{\\s*\\})`
  );
  const content = tree.read(path, 'utf8') ?? '';
  // The formatter may have dropped the semicolon.
  const member = change.member.replace(/;$/, '');
  if (new RegExp(`\\b${member}\\b`).test(content)) return;
  const isEmpty = emptyState.test(content);
  const declaration = `export interface ${state} {\n    ${change.member}`;

  safeReplace(
    `Add '${change.member}' to ${state}`,
    path,
    [isEmpty ? emptyState : `export interface ${state} {`, /^/],
    [isEmpty ? `${declaration}\n  }` : declaration, `${change.importLine}\n`],
    tree
  );
}
