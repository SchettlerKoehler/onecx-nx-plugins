import { skipWhenApplied } from '../../shared/already-generated';
import type { GeneratorStep } from '../../shared/generator.utils';
import type { DetailsGeneratorSchema } from '../schema';
import { FeatureModuleStep } from './feature-module.step';
import { FeatureReducerStep } from './feature-reducer.step';
import { FeatureRoutesStep } from './feature-routes.step';
import { FeatureStateStep } from './feature-state.step';
import { GeneralOpenAPIStep } from './general-openapi.step';
import { GeneralTranslationsStep } from './general-translations.step';

/** The steps that add the details page itself to the feature. */
export function detailsSteps(): GeneratorStep<DetailsGeneratorSchema>[] {
  return [
    new FeatureModuleStep(),
    skipWhenApplied(new FeatureRoutesStep()),
    skipWhenApplied(new FeatureStateStep()),
    skipWhenApplied(new FeatureReducerStep()),
    new GeneralTranslationsStep(),
    new GeneralOpenAPIStep(),
  ];
}
