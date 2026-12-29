import { Tree, names } from '@nx/devkit';
import { GeneratorStep } from '../../shared/generator.utils';
import {
  openBffContract,
  saveBffContract,
} from '../../shared/openapi/bff-contract';
import { ReactFeatureGeneratorSchema } from '../schema';
import { COMMENT_KEY } from '../../shared/openapi/openapi.utils';

export class GeneralOpenAPIStep
  implements GeneratorStep<ReactFeatureGeneratorSchema>
{
  process(tree: Tree, options: ReactFeatureGeneratorSchema): void {
    const resource = options.resource;
    const propertyName = names(options.resource).propertyName;

    const apiUtil = openBffContract(tree);
    apiUtil
      .tags()
      .add(
        `${propertyName}`,
        {
          name: `${propertyName}`,
          description: `Managing ${resource} items`,
        },
        {
          existStrategy: 'skip',
        }
      )
      .done()
      .schemas()
      .set(
        `${resource}`,
        {
          type: 'object',
          required: ['id'],
          properties: {
            modificationCount: {
              type: 'integer',
              format: 'int32',
            },
            creationDate: {
              $ref: '#/components/schemas/OffsetDateTime',
            },
            creationUser: {
              type: 'string',
              readOnly: true,
            },
            modificationDate: {
              $ref: '#/components/schemas/OffsetDateTime',
            },
            modificationUser: {
              type: 'string',
              readOnly: true,
            },
            id: {
              type: 'string',
              readOnly: true,
            },
            [COMMENT_KEY]: 'ACTION E: Add entity properties',
          },
        },
        {
          existStrategy: 'skip',
        }
      )
      .done();

    saveBffContract(tree, apiUtil);
  }

  getTitle(): string {
    return 'Adapting Entity Schema in OpenAPI';
  }
}
