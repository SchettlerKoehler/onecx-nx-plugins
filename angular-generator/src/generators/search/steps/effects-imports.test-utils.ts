import { createTree } from '@nx/devkit/testing';
import * as ts from 'typescript';
import { SearchEffectsStep as CreateUpdateStep } from '../../create-update/steps/search-effects.step';
import { SearchEffectsStep as DeleteStep } from '../../delete/steps/search-effects.step';
import {
  effectsPath,
  options,
  renderEffects,
} from './effects-generation.test-utils';

const declarations = `
declare module '*' {
  export class Actions { pipe(...args: any[]): any }
  export class Store { select(...args: any[]): any }
  export class ActivatedRoute {}
  export class Router {}
  export class BookAPIService {
    createBook(...args: any[]): any;
    updateBookById(...args: any[]): any;
    deleteBookById(...args: any[]): any;
  }
  export class PortalDialogService { openDialog<T>(...args: any[]): any }
  export class PortalMessageService { success(...args: any[]): any; error(...args: any[]): any }
  export class ExportDataService {}
  export interface Book { id: string }
  export interface CreateBookRequest {}
  export interface UpdateBookRequest {}
  export interface Action {}
  export interface DialogState<T> { button: string; result: T }
  export const bookSearchActions: any, bookSearchSelectors: any, OpenngIcons: any;
  export const BookCreateUpdateComponent: any;
  export const searchOnNavigation: any, syncSearchParams: any;
  export const searchBookItems: any, displaySearchErrors: any, exportSearchResults: any;
  export function inject<T>(token: new (...args: any[]) => T): T;
  export function Injectable(): ClassDecorator;
  export const createEffect: any, ofType: any, concatLatestFrom: any;
  export const catchError: any, filter: any, map: any, mergeMap: any, of: any, switchMap: any, tap: any;
}`;

/** Applies TypeScript's import cleanup to a generated source file. */
export function organizeImports(source: string): string {
  const file = '/effects.ts';
  const host: ts.LanguageServiceHost = {
    getScriptFileNames: () => [file],
    getScriptVersion: () => '0',
    getScriptSnapshot: (name) =>
      name === file ? ts.ScriptSnapshot.fromString(source) : undefined,
    getCurrentDirectory: () => '/',
    getCompilationSettings: () => ({}),
    getDefaultLibFileName: ts.getDefaultLibFilePath,
    fileExists: (name) => name === file,
    readFile: (name) => (name === file ? source : undefined),
    readDirectory: () => [],
  };
  const changes = ts
    .createLanguageService(host)
    .organizeImports({ type: 'file', fileName: file }, {}, {});
  return applyImportChanges(source, changes);
}

function applyImportChanges(
  source: string,
  changes: readonly ts.FileTextChanges[]
): string {
  return changes
    .flatMap((change) => change.textChanges)
    .sort((a, b) => b.span.start - a.span.start)
    .reduce(
      (text, change) =>
        text.slice(0, change.span.start) +
        change.newText +
        text.slice(change.span.start + change.span.length),
      source
    );
}

/** Generates effects after TypeScript removes unused search imports. */
export function generateCleanedEffects(order: ('create' | 'delete')[]): string {
  return generateEffects(organizeImports(renderEffects('search')), order);
}

/** Applies mutation effects to an existing search effects file. */
export function generateEffects(
  source: string,
  order: ('create' | 'delete')[]
): string {
  const tree = createTree();
  tree.write(effectsPath, source);
  const steps = { create: new CreateUpdateStep(), delete: new DeleteStep() };
  for (const name of order) steps[name].process(tree, options);
  const result = tree.read(effectsPath, 'utf8');
  if (result === null)
    throw new Error(`Missing generated effects: ${effectsPath}`);
  return result;
}

/** Type-checks generated effects against isolated collaborator declarations. */
export function effectsDiagnostics(source: string): string[] {
  const file = '/effects.ts';
  const stub = '/collaborators.d.ts';
  const options: ts.CompilerOptions = {
    noEmit: true,
    skipLibCheck: true,
    types: [],
    experimentalDecorators: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  };
  const host = ts.createCompilerHost(options);
  const readFile = host.readFile.bind(host);
  const fileExists = host.fileExists.bind(host);
  host.readFile = (name) =>
    name === file ? source : name === stub ? declarations : readFile(name);
  host.fileExists = (name) =>
    name === file || name === stub || fileExists(name);
  const program = ts.createProgram([file, stub], options, host);
  return ts
    .getPreEmitDiagnostics(program)
    .map((diagnostic) =>
      ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
    );
}
