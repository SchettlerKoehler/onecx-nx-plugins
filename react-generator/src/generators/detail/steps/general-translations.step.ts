import { Tree, joinPathFragments, names, updateJson } from '@nx/devkit';
import * as fs from 'fs';
import path = require('path');

import { DetailsGeneratorSchema } from '../schema';
import { GeneratorStep } from '../../shared/generator.utils';
import { renderJsonFile } from '@onecx/generator-utils';
import { deepMerge } from '@onecx/generator-utils';

export class GeneralTranslationsStep
  implements GeneratorStep<DetailsGeneratorSchema>
{
  process(tree: Tree, options: DetailsGeneratorSchema): void {
    const folderPath = 'src/i18n/sources';
    const masterJsonPath = path.resolve(
      __dirname,
      '../input-files/i18n/master.json.template'
    );

    const masterJsonContent = renderJsonFile(masterJsonPath, {
      ...options,
      featureConstantName: names(options.featureName).constantName,
      featureClassName: names(options.featureName).className,
      resourceConstantName: names(options.resource).constantName,
      resourceClassName: names(options.resource).className,
    });

    tree.children(folderPath).forEach((file) => {
      updateJson(tree, joinPathFragments(folderPath, file), (json) => {
        const jsonPath = joinPathFragments(
          path.resolve(__dirname, '../input-files/i18n/'),
          file + '.template'
        );
        let jsonContent = {};
        if (fs.existsSync(jsonPath)) {
          jsonContent = renderJsonFile(jsonPath, {
            ...options,
            featureConstantName: names(options.featureName).constantName,
            featureClassName: names(options.featureName).className,
            resourceConstantName: names(options.resource).constantName,
            resourceClassName: names(options.resource).className,
          });
        }
        json = deepMerge(masterJsonContent, jsonContent, json);
        return json;
      });
    });
  }
  getTitle(): string {
    return 'Adapting Translations';
  }
}
