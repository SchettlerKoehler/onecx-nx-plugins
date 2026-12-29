import { skipWhenApplied } from '../../shared/already-generated';
import type { GeneratorStep } from '../../shared/generator.utils';
import type { SearchGeneratorSchema } from '../../search/schema';
import { SearchActionsStep } from './search-actions.step';
import { SearchComponentTestsStep } from './search-component-spec.step';
import { SearchComponentStep } from './search-component.step';
import { SearchEffectsSpecStep } from './search-effects.spec.step';
import { SearchEffectsStep } from './search-effects.step';
import { SearchHTMLStep } from './search-html.step';

/** Steps that connect an existing search page to the details page, in order. */
export function searchPageSteps(): GeneratorStep<SearchGeneratorSchema>[] {
  return [
    skipWhenApplied(new SearchHTMLStep()),
    skipWhenApplied(new SearchComponentStep()),
    skipWhenApplied(new SearchComponentTestsStep()),
    skipWhenApplied(new SearchActionsStep()),
    skipWhenApplied(new SearchEffectsStep()),
    skipWhenApplied(new SearchEffectsSpecStep()),
  ];
}
