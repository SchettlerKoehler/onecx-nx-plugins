import { Tree, names } from '@nx/devkit';

import { safeReplace } from '@onecx/generator-utils';
import { fillPlaceholders } from '../../shared/fill-placeholders';
import { GeneratorStep } from '../../shared/generator.utils';
import { writeSearchEffectSuites } from '../../shared/search-effects-spec';
import { detectMockApi, MockApi } from '../../shared/test-runner';
import { createUpdateSpecs } from './search-effects-specs';
import { CreateUpdateGeneratorSchema } from '../schema';

interface SearchEffectsSpecContext {
  mockApi: MockApi;
  featureName: string;
  resource: string;
  resourceClassName: string;
  resourcePropertyName: string;
  resourceConstantName: string;
  createRequestPropertyName: string;
  updateRequestPropertyName: string;
  updateResponseName: string;
  filePath: string;
  setupPath: string;
}

interface LegacyImportsContext extends SearchEffectsSpecContext {
  content: string;
  splitSpecs: boolean;
}

export class SearchEffectsSpecStep
  implements GeneratorStep<CreateUpdateGeneratorSchema>
{
  process(tree: Tree, options: CreateUpdateGeneratorSchema): void {
    const context = getContext(tree, options);
    const content = tree.read(context.filePath, 'utf8') ?? '';
    const splitSpecs = tree.exists(context.setupPath);
    if (!splitSpecs && content.includes(`describe('createButtonClicked$'`)) {
      return;
    }

    updateLegacyImports(tree, { ...context, content, splitSpecs });
    const spec = renderSpecs(context);
    writeSpec(tree, { ...context, spec, splitSpecs });
  }

  getTitle(): string {
    return 'Adapting Search Effects Spec (create/update)';
  }
}

function getContext(
  tree: Tree,
  options: CreateUpdateGeneratorSchema
): SearchEffectsSpecContext {
  const featureFileName = names(options.featureName).fileName;
  const resourceFileName = names(options.resource).fileName;
  const searchPath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search`;
  return {
    mockApi: detectMockApi(tree),
    featureName: options.featureName,
    resource: options.resource,
    resourceClassName: names(options.resource).className,
    resourcePropertyName: names(options.resource).propertyName,
    resourceConstantName: names(options.resource).constantName,
    createRequestPropertyName: names(options.createRequestName).propertyName,
    updateRequestPropertyName: names(options.updateRequestName).propertyName,
    updateResponseName: names(options.updateResponseName).className,
    filePath: `${searchPath}.effects.spec.ts`,
    setupPath: `${searchPath}.effects-test-setup.ts`,
  };
}

function updateLegacyImports(
  tree: Tree,
  context: LegacyImportsContext
): void {
  if (context.splitSpecs) return;
  const { content, filePath, updateResponseName } = context;
  if (!content.includes('PortalDialogService') || !content.includes(`from '@onecx/angular-accelerator'`)) {
    safeReplace('Add PortalDialogService import', filePath, [/^/], [`import { PortalDialogService } from '@onecx/angular-accelerator';\n`], tree);
  }
  if (content.includes('providers: [') && !content.includes('PortalDialogService')) {
    safeReplace('Add PortalDialogService provider', filePath, ['providers: ['], [`providers: [\n        { provide: PortalDialogService, useValue: { openDialog: ${context.mockApi}.fn() } },`], tree);
  }
  if (!content.includes(` ${updateResponseName}`)) {
    safeReplace(`Add import of ${updateResponseName} to effects spec`, filePath, [`} from 'src/app/shared/generated'`], [`, ${updateResponseName} } from 'src/app/shared/generated'`], tree);
  }
}

function renderSpecs(context: SearchEffectsSpecContext): string {
  return fillPlaceholders(createUpdateSpecs, context);
}

function writeSpec(
  tree: Tree,
  context: SearchEffectsSpecContext & { spec: string; splitSpecs: boolean }
): void {
  const { featureName, resource, spec, splitSpecs, updateResponseName } = context;
  const marker = '// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>';
  if (splitSpecs) return writeSearchEffectSuites(tree, {
    featureName, resource, source: spec,
    extraImports: `import type { HttpEvent } from '@angular/common/http';\nimport type { ${updateResponseName} } from 'src/app/shared/generated';`,
  });
  safeReplace(
    `Add create/update effect tests to search effects spec file. Look for the marker comment '${marker}' in ${context.filePath} and insert the test code above it.`,
    context.filePath,
    [marker],
    [spec.replace(/\$/g, '$$$$') + `\n  ${marker}`],
    tree
  );
}
