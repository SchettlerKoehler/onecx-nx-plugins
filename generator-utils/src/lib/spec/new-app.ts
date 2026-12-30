/**
 * How create-workspace hands a spec to the preset of a generator: as one
 * option, because create-nx-workspace splits its command line at spaces.
 */
import type { SpecApp, SpecWorkspace } from './model';
import { parseSpec } from './parse-spec';

export function encodeSpec(content: string): string {
  return Buffer.from(content, 'utf-8').toString('base64url');
}

export function readNewAppSpec(specContent: string) {
  const content = Buffer.from(specContent, 'base64url').toString('utf-8');
  const parse = (workspace?: SpecWorkspace) =>
    parseSpec(content, 'The spec file', { mode: 'new-app', workspace });
  const { flavor, directory, ...appOptions } = parse().app as SpecApp;
  return {
    /** The options of the app generator that the spec sets. */
    appOptions,
    /** The features to write, checked against the written app. */
    featuresFor: (workspace: SpecWorkspace) => parse(workspace).features,
  };
}
