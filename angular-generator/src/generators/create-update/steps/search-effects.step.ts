import { Tree, names } from '@nx/devkit';
import * as ts from 'typescript';

import { safeReplace } from '@onecx/generator-utils';
import { GeneratorStep } from '../../shared/generator.utils';
import {
  missingSearchEffectsImports,
  suppliedSymbols,
} from '../../shared/search-effects-imports';
import { CreateUpdateGeneratorSchema } from '../schema';
import { createUpdateEffectsTemplate } from './search-effects-template';
import {
  isAlreadyGenerated,
  searchPageFile,
} from '../../shared/already-generated';

/** Module specifier the generated request types are imported under. */
const generatedModule = 'src/app/shared/generated';

/** Module specifiers the generated API barrel is imported under in effects files. */
const generatedModules = [
  generatedModule,
  '../../../shared/generated',
  '../../../../shared/generated',
];

interface SearchEffectsContext {
  featureFileName: string;
  resourceFileName: string;
  resourceClassName: string;
  resourceConstantName: string;
  resourcePropertyName: string;
  createRequestName: string;
  updateRequestName: string;
  createRequestPropertyName: string;
  updateRequestPropertyName: string;
}

export class SearchEffectsStep
  implements GeneratorStep<CreateUpdateGeneratorSchema>
{
  isApplied(tree: Tree, options: CreateUpdateGeneratorSchema): boolean {
    return isAlreadyGenerated(
      tree,
      searchPageFile(options, 'effects.ts'),
      'refreshSearchAfterCreateUpdate$'
    );
  }

  process(tree: Tree, options: CreateUpdateGeneratorSchema): void {
    const context = getContext(options);
    const filePath = getEffectsPath(context);
    const content = tree.read(filePath, 'utf8') ?? '';
    const find = [/^/, 'searchByUrl$'];
    const replaceWith = [
      getImports(content, context),
      getGeneratedEffects(context),
    ];

    if (!content.includes('inject(PortalDialogService)')) {
      find.push('private readonly actions$ = inject(Actions)');
      replaceWith.push(`
        private readonly actions$ = inject(Actions)
        private readonly portalDialogService = inject(PortalDialogService)
      `);
    }

    safeReplace(
      `Enhance ${context.resourceClassName}SearchEffects by adding create and edit effects, integrating PortalDialogService for dialog management, and updating imports to include necessary modules and services`,
      filePath,
      find,
      replaceWith,
      tree
    );
  }

  getTitle(): string {
    return 'Adapting Search Effects (create/update)';
  }
}

function getContext(
  options: CreateUpdateGeneratorSchema
): SearchEffectsContext {
  return {
    featureFileName: names(options.featureName).fileName,
    resourceFileName: names(options.resource).fileName,
    resourceClassName: names(options.resource).className,
    resourceConstantName: names(options.resource).constantName,
    resourcePropertyName: names(options.resource).propertyName,
    createRequestName: options.createRequestName,
    updateRequestName: options.updateRequestName,
    createRequestPropertyName: names(options.createRequestName).propertyName,
    updateRequestPropertyName: names(options.updateRequestName).propertyName,
  };
}

function getEffectsPath(context: SearchEffectsContext): string {
  return `src/app/${context.featureFileName}/pages/${context.resourceFileName}-search/${context.resourceFileName}-search.effects.ts`;
}

function getImports(content: string, context: SearchEffectsContext): string {
  const source = parse(content);
  const dialogImport = content.includes('inject(PortalDialogService)')
    ? ''
    : `import { PortalDialogService } from '@onecx/angular-accelerator';\n`;
  const dialogStateImport = supplied(source, 'DialogState')
    ? ''
    : `import type { DialogState } from '@onecx/angular-accelerator';\n`;
  return (
    missingSearchEffectsImports(content, context) +
    dialogImport +
    dialogStateImport +
    getRequestImport(source, context) +
    getComponentImport(content, context)
  );
}

/** Emits only the request symbols no existing import statement supplies yet. */
function getRequestImport(
  source: ts.SourceFile,
  context: SearchEffectsContext
): string {
  const supplied = generatedSymbols(source);
  const missing = [
    context.resourceClassName,
    context.createRequestName,
    context.updateRequestName,
  ].filter((symbol) => !supplied.has(symbol));
  return missing.length
    ? `import type {\n        ${missing.join(
        ',\n        '
      )},\n      } from '${generatedModule}';`
    : '';
}

function getComponentImport(
  content: string,
  context: SearchEffectsContext
): string {
  const component = `${context.resourceClassName}CreateUpdateComponent`;
  return content.includes(`import { ${component} } from`)
    ? ''
    : `import { ${component} } from './dialogs/${context.resourceFileName}-create-update/${context.resourceFileName}-create-update.component';`;
}

function parse(content: string): ts.SourceFile {
  return ts.createSourceFile(
    'effects.ts',
    content,
    ts.ScriptTarget.Latest,
    true
  );
}

/** Symbols the generated module already provides, however the module is spelled. */
function generatedSymbols(source: ts.SourceFile): Set<string> {
  const supplied = new Set<string>();
  for (const module of generatedModules) {
    for (const symbol of suppliedSymbols(source, module)) supplied.add(symbol);
  }
  return supplied;
}

function supplied(source: ts.SourceFile, symbol: string): boolean {
  return suppliedSymbols(source, '@onecx/angular-accelerator').has(symbol);
}

function getGeneratedEffects(context: SearchEffectsContext): string {
  return createUpdateEffectsTemplate
    .replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
      return context[key as keyof SearchEffectsContext] ?? '';
    })
    .replace(
      '@@createRequestPropertyName@@',
      context.createRequestPropertyName
    );
}
