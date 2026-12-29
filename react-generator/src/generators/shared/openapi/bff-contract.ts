import {
  generateFiles,
  joinPathFragments,
  names,
  readJson,
  Tree,
} from '@nx/devkit';

import { OpenAPIUtil } from './openapi.utils';

const FOLDER = 'src/assets/api';
export const BFF_CONTRACT = `${FOLDER}/openapi-bff.yaml`;

const stringProperties = (...keys: string[]) => ({
  type: 'object',
  properties: Object.fromEntries(keys.map((key) => [key, { type: 'string' }])),
});

const listOf = (schema: string) => ({
  type: 'array',
  items: { $ref: `#/components/schemas/${schema}` },
});

/** Schemas that the generated endpoints and entities refer to. */
const COMMON_SCHEMAS = {
  OffsetDateTime: { type: 'string', format: 'date-time' },
  ProblemDetailResponse: {
    type: 'object',
    properties: {
      errorCode: { type: 'string' },
      detail: { type: 'string' },
      params: listOf('ProblemDetailParam'),
      invalidParams: listOf('ProblemDetailInvalidParam'),
    },
  },
  ProblemDetailParam: stringProperties('key', 'value'),
  ProblemDetailInvalidParam: stringProperties('name', 'message'),
};

/**
 * Opens the BFF contract of the application, creating it if it is missing, and
 * adds the common schemas it does not define yet.
 */
export function openBffContract(tree: Tree): OpenAPIUtil {
  if (!tree.exists(BFF_CONTRACT)) {
    generateFiles(
      tree,
      joinPathFragments(__dirname, '../../files/src/assets/api'),
      FOLDER,
      { fileName: names(readJson(tree, 'package.json').name).fileName }
    );
  }
  const contract = new OpenAPIUtil(tree.read(BFF_CONTRACT, 'utf8'));
  const schemas = contract.schemas();
  Object.entries(COMMON_SCHEMAS).forEach(([name, schema]) =>
    schemas.set(name, schema)
  );
  return contract;
}

export function saveBffContract(tree: Tree, contract: OpenAPIUtil): void {
  tree.write(BFF_CONTRACT, contract.finalize());
}
