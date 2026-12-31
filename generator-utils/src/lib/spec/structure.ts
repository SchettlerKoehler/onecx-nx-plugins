/** Checks a spec file against the JSON schema that ships with the generators. */
import Ajv, { ErrorObject } from 'ajv';
import { readFileSync } from 'fs';
import { join } from 'path';

import type { SpecFamily } from './model';

const FLAVORS: Record<SpecFamily, string[]> = {
  angular: ['angular', 'ngrx', 'standalone-ngrx'],
  react: ['react'],
};

export const ALL_FLAVORS = Object.values(FLAVORS).flat();

export function familyOf(flavor: unknown): SpecFamily | undefined {
  return (Object.keys(FLAVORS) as SpecFamily[]).find((family) =>
    FLAVORS[family].includes(flavor as string)
  );
}

export function schemaPath(family: SpecFamily): string {
  return join(__dirname, `${family}-spec.schema.json`);
}

/** `/features/0/name` as `features[0].name`. */
function placeOf(instancePath: string): string {
  const place = instancePath
    .split('/')
    .slice(1)
    .map((part) => (/^\d+$/.test(part) ? `[${part}]` : `.${part}`))
    .join('');
  return place.replace(/^\./, '') || '(file)';
}

type Describe = (error: ErrorObject) => string;

const DESCRIPTIONS: Record<string, Describe> = {
  required: ({ params }) =>
    `missing required key "${params['missingProperty']}"`,
  additionalProperties: ({ params, parentSchema }) =>
    `unknown key "${params['additionalProperty']}". Allowed: ${Object.keys(
      parentSchema?.['properties']
    ).join(', ')}`,
  type: ({ params }) =>
    params['type'] === 'object'
      ? 'must be an object'
      : `must be ${params['type']}`,
  const: ({ params }) => `must be ${params['allowedValue']}`,
  enum: ({ params }) => `must be one of ${params['allowedValues'].join(', ')}`,
  minLength: () => 'must not be empty',
  pattern: ({ data, parentSchema }) =>
    `"${data}" is invalid. ${parentSchema?.['description']}`,
};

/** @returns one line per mistake */
export function structureErrors(family: SpecFamily, data: unknown): string[] {
  const schema = JSON.parse(readFileSync(schemaPath(family), 'utf-8'));
  const ajv = new Ajv({ allErrors: true, verbose: true, strict: false });
  const validate = ajv.compile(schema);
  validate(data);
  return (
    (validate.errors ?? [])
      // "if" only says that its "then" failed, which has errors of its own.
      .filter((error) => error.keyword !== 'if')
      .map(
        (error) =>
          `${placeOf(error.instancePath)}: ${DESCRIPTIONS[error.keyword](
            error
          )}`
      )
  );
}
