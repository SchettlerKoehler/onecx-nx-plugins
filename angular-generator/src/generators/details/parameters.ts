import { names } from '@nx/devkit';

import { GeneratorProcessor } from '../shared/generator.utils';
import type { GeneratorParameter } from '../shared/parameters.utils';
import type { DetailsGeneratorSchema } from './schema';

type Parameter = GeneratorParameter<DetailsGeneratorSchema>;

/** A schema name of the generated API, asked for when names are customized. */
function apiName(
  key: string,
  pattern: (resource: string) => string,
  prompt: string
): Parameter {
  return {
    key,
    type: 'text',
    required: 'interactive',
    default: (values) => pattern(names(values.resource).className),
    prompt,
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  };
}

/** Like `apiName`, for the schemas only an editable page needs. */
function updateName(kind: 'Request' | 'Response'): Parameter {
  return {
    ...apiName(
      `update${kind}Name`,
      (resource) => `Update${resource}${kind}`,
      `Provide a name for the update ${kind.toLowerCase()} (e.g. UpdateBook${kind}): `
    ),
    showRules: [
      { showIf: (values) => values.customizeNamingForAPI && values.editMode },
    ],
  };
}

function option(key: string, prompt: string): Parameter {
  return {
    key,
    type: 'boolean',
    required: 'interactive',
    default: false,
    prompt,
    showInSummary: true,
  };
}

export const PARAMETERS: Parameter[] = [
  {
    key: 'customizeNamingForAPI',
    type: 'boolean',
    required: 'interactive',
    default: false,
    prompt: 'Do you want to customize the names for the generated API?',
  },
  {
    ...apiName(
      'resource',
      String,
      'Provide a name for the Resource (e.g. Book): '
    ),
    default: (values) => names(values.featureName).className,
  },
  apiName(
    'getResponseName',
    (resource) => `Get${resource}Response`,
    'Provide a name for the GetResourceResponse (e.g. GetBookResponse): '
  ),
  option('editMode', 'Do you want to have an Edit Mode for this page?'),
  updateName('Request'),
  updateName('Response'),
  option('allowDelete', 'Do you want to have a Delete Button on this page?'),
  {
    key: 'serviceName',
    type: 'text',
    required: 'never',
    default: (values) =>
      GeneratorProcessor.getServiceName(names(values.resource).className),
  },
];
