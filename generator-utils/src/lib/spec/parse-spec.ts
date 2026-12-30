import { readFileSync } from 'fs';
import { parse } from 'yaml';

import type { Spec, SpecFamily, SpecMode } from './model';
import { applyRules } from './rules';
import { ALL_FLAVORS, familyOf, structureErrors } from './structure';

/** A spec that cannot be used; the message lists every mistake. */
export class SpecError extends Error {
  constructor(source: string, errors: string[]) {
    super(
      `${source} is not a valid spec:\n${errors
        .map((error) => `  - ${error}`)
        .join('\n')}`
    );
    this.name = 'SpecError';
  }
}

export function readSpecFile(path: string): string {
  try {
    return readFileSync(path, 'utf-8');
  } catch (error) {
    throw new Error(
      `Cannot read the spec file ${path}: ${(error as Error).message}`
    );
  }
}

function parseYaml(content: string, source: string): unknown {
  try {
    return parse(content);
  } catch (error) {
    throw new Error(
      `${source} is not valid YAML: ${(error as Error).message.trim()}`
    );
  }
}

/** The family of the file, or why it cannot be told. */
function familyFor(data: unknown, options: SpecMode, source: string) {
  if (options.mode === 'existing-app') return options.family;
  const flavor = (data as { app?: { flavor?: unknown } } | null)?.app?.flavor;
  const family = familyOf(flavor);
  if (!family) {
    throw new SpecError(source, [
      `app.flavor is required. Use one of: ${ALL_FLAVORS.join(', ')}`,
    ]);
  }
  return family;
}

/** Errors about the file as a whole, which depend on what it is used for. */
function usageErrors(data: unknown, options: SpecMode): string[] {
  if (options.mode === 'new-app') return [];
  const { app, features } = (data ?? {}) as Partial<Record<string, unknown>>;
  return [
    ...(app === undefined
      ? []
      : ['app: only create-workspace takes this section, remove it']),
    ...(features === undefined || (features as unknown[]).length === 0
      ? ['features: nothing to add']
      : []),
  ];
}

/**
 * Reads and checks a whole spec file before anything is written.
 * @param source how errors name the file
 * @returns the spec with features and pages in the order to write them
 */
export function parseSpec(
  content: string,
  source: string,
  options: SpecMode
): Spec & { family: SpecFamily } {
  const data = parseYaml(content, source);
  const family = familyFor(data, options, source);
  const rules = applyRules(family, data, options.workspace);
  const errors = [
    ...structureErrors(family, data),
    ...usageErrors(data, options),
    ...rules.errors,
  ];
  if (errors.length > 0) throw new SpecError(source, errors);
  const { app } = data as Spec;
  return { version: 1, app, features: rules.features, family };
}
