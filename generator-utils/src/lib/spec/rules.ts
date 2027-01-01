/**
 * The rules a JSON schema cannot express: what contradicts another entry of the
 * file or the existing app. Entries the schema already refused are skipped, so
 * that all mistakes show at once.
 */
import { angularSearchFolder, Claim, claimsOf } from './claims';
import { classNameOf, fileNameOf } from './names';
import type { SpecFamily, SpecFeature, SpecPage, SpecWorkspace } from './model';

/** The order in which features get their pages. */
const PAGE_ORDER: Record<SpecFamily, string[]> = {
  angular: ['search', 'details', 'create-update', 'delete', 'ngrx-page'],
  react: ['search', 'details', 'page'],
};

/** Folders the generated app already has below `src/app`. */
const RESERVED_ANGULAR_FEATURES = ['shared'];

interface Entry<T> {
  value: T;
  place: string;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function entries(value: unknown, place: string): Entry<unknown>[] {
  return Array.isArray(value)
    ? value.map((item, index) => ({
        value: item,
        place: `${place}[${index}]`,
      }))
    : [];
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

/** A page the schema accepts far enough to be checked, with its resource. */
function usablePage(
  family: SpecFamily,
  value: unknown,
  resource: string
): SpecPage | undefined {
  if (
    !isObject(value) ||
    !PAGE_ORDER[family].includes(value['type'] as string)
  ) {
    return undefined;
  }
  const type = value['type'] as string;
  if (type === 'ngrx-page' || type === 'page') {
    return text(value['pageName']) ? { ...value, type } : undefined;
  }
  return {
    ...value,
    type,
    resource: classNameOf(text(value['resource']) ?? resource),
  };
}

function usableFeatures(family: SpecFamily, data: unknown) {
  const features = isObject(data) ? data['features'] : undefined;
  return entries(features, 'features').flatMap(({ value, place }) => {
    if (!isObject(value) || !text(value['name'])) return [];
    const name = value['name'] as string;
    const resource = classNameOf(text(value['resource']) ?? name);
    const pages = entries(value['pages'], `${place}.pages`).flatMap((page) => {
      const usable = usablePage(family, page.value, resource);
      return usable ? [{ value: usable, place: page.place }] : [];
    });
    return [{ place, value: { name, resource, pages } }];
  });
}

type CheckedFeature = ReturnType<typeof usableFeatures>[number];

function featureErrors(
  family: SpecFamily,
  { value, place }: CheckedFeature,
  app: SpecWorkspace | undefined
): { exists: boolean; errors: string[] } {
  const file = fileNameOf(value.name);
  if (family === 'angular' && RESERVED_ANGULAR_FEATURES.includes(file)) {
    const error = `${place}.name: the name "${value.name}" is reserved`;
    return { exists: false, errors: [error] };
  }
  if (!app) return { exists: false, errors: [] };
  const [directory, main] =
    family === 'angular'
      ? [`src/app/${file}`, `src/app/${file}/${file}.module.ts`]
      : [`src/pages/${file}`, `src/pages/${file}/index.tsx`];
  const exists = app.exists(main);
  const blocked =
    !exists && app.exists(directory) && app.children(directory).length > 0;
  return {
    exists,
    errors: blocked
      ? [`${place}.name: ${directory} exists but is not a feature`]
      : [],
  };
}

/** What the pages checked so far take, and the existing app. */
interface Context {
  family: SpecFamily;
  app: SpecWorkspace | undefined;
  seen: Map<string, string>;
}

/** The first claim of the page that the file or the app already holds. */
function claimError(
  claims: Claim[],
  place: string,
  { seen, app }: Context
): string | undefined {
  for (const claim of claims) {
    const other = seen.get(claim.key);
    if (other) return claim.onlyOne ?? `same page as ${other}`;
    const taken = app && claim.taken(app);
    if (taken) return taken;
  }
  claims.forEach((claim) => seen.set(claim.key, place));
  return undefined;
}

/** Angular create/update and delete extend the search page of the resource. */
function searchError(
  feature: CheckedFeature['value'],
  page: SpecPage,
  { family, app }: Context
): string | undefined {
  if (
    family !== 'angular' ||
    !['create-update', 'delete'].includes(page.type)
  ) {
    return undefined;
  }
  const resource = page.resource as string;
  const inFile = feature.pages.some(
    ({ value }) => value.type === 'search' && value.resource === resource
  );
  return inFile || app?.exists(angularSearchFolder(feature.name, resource))
    ? undefined
    : `${page.type} needs a search page for "${resource}" in feature "${feature.name}"`;
}

function pageErrors(
  feature: CheckedFeature['value'],
  context: Context
): string[] {
  return feature.pages.flatMap(({ value: page, place }) => {
    const error =
      searchError(feature, page, context) ??
      claimError(claimsOf(context.family, feature.name, page), place, context);
    return error ? [`${place}: ${error}`] : [];
  });
}

function appTypeError(
  family: SpecFamily,
  app: SpecWorkspace
): string | undefined {
  const { dependencies, devDependencies } = JSON.parse(
    app.read('package.json', 'utf-8') ?? '{}'
  );
  const installed = Object.keys({ ...dependencies, ...devDependencies });
  if (family === 'react') {
    return installed.includes('react') ? undefined : 'this is not a React app';
  }
  return installed.some((name) => name.startsWith('@ngrx/'))
    ? undefined
    : 'this is not an NgRx app';
}

function order(family: SpecFamily, pages: SpecPage[]): SpecPage[] {
  const key = (page: SpecPage) =>
    `${PAGE_ORDER[family].indexOf(page.type)}:${fileNameOf(
      (page.pageName ?? page.resource) as string
    )}`;
  return [...pages].sort((a, b) => key(a).localeCompare(key(b), 'en'));
}

function checkFeature(
  feature: CheckedFeature,
  context: Context & { names: Set<string> }
): { errors: string[]; feature: SpecFeature } {
  const { name, resource, pages } = feature.value;
  const duplicate = context.names.has(fileNameOf(name))
    ? [`${feature.place}.name: duplicate feature "${name}"`]
    : [];
  context.names.add(fileNameOf(name));
  const { exists, errors } = featureErrors(
    context.family,
    feature,
    context.app
  );
  const found = pages.map(({ value }) => value);
  return {
    errors: [...duplicate, ...errors, ...pageErrors(feature.value, context)],
    feature: { name, resource, exists, pages: order(context.family, found) },
  };
}

function byName(a: SpecFeature, b: SpecFeature): number {
  return fileNameOf(a.name).localeCompare(fileNameOf(b.name), 'en');
}

/** @returns the mistakes and, in the order to write them, the features */
export function applyRules(
  family: SpecFamily,
  data: unknown,
  app: SpecWorkspace | undefined
): { errors: string[]; features: SpecFeature[] } {
  const context = {
    family,
    app,
    seen: new Map<string, string>(),
    names: new Set<string>(),
  };
  const typeError = app && appTypeError(family, app);
  const checked = usableFeatures(family, data).map((feature) =>
    checkFeature(feature, context)
  );
  const features = checked.map(({ feature }) => feature).sort(byName);
  return {
    errors: [
      ...(typeError ? [`(app): ${typeError}`] : []),
      ...checked.flatMap(({ errors }) => errors),
    ],
    features,
  };
}
