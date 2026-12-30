/**
 * What each page type takes up in an app. Two pages of a spec must not take the
 * same thing, and a new page must not take what the app already uses.
 */
import { classNameOf, fileNameOf } from './names';
import type { SpecFamily, SpecPage, SpecWorkspace } from './model';

export interface Claim {
  /** Pages with the same key exclude each other. */
  key: string;
  /** Set if different pages collide here: what to say instead of "same page". */
  onlyOne?: string;
  /** The error if the app already uses it. */
  taken: (app: SpecWorkspace) => string | undefined;
}

/** Something whose existence shows in a path of the app. */
function path(key: string, target: string, message: string): Claim {
  return {
    key,
    taken: (app) => (app.exists(target) ? message : undefined),
  };
}

function folder(target: string): Claim {
  return path(target, target, `the page already exists (${target})`);
}

/** Something recognised by the content of a file. */
function content(
  key: string,
  { file, marker, message }: { file: string; marker: RegExp; message: string }
): Claim {
  return {
    key,
    taken: (app) =>
      marker.test(app.read(file, 'utf-8') ?? '') ? message : undefined,
  };
}

/** Names may still be invalid here; they are reported, not interpreted. */
function literal(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A key of the feature's state, which only one page of the feature can use. */
function stateKey(feature: string, key: string): Claim {
  const name = fileNameOf(feature);
  const onlyOne = `feature "${feature}" can use "${key}" only once: a ${key} page and an ngrx-page named "${key}" share it`;
  const reducers = content(`state:${name}/${key}`, {
    file: `src/app/${name}/${name}.reducers.ts`,
    marker: new RegExp(`\\b${literal(key)}:`),
    message: onlyOne,
  });
  return { ...reducers, onlyOne };
}

/** The search page of an Angular app, which create/update and delete extend. */
export function angularSearchFolder(feature: string, resource: string): string {
  return `src/app/${fileNameOf(feature)}/pages/${fileNameOf(resource)}-search`;
}

/** Create/update and delete add no folder; the search actions show them. */
function searchAction(
  feature: string,
  resourceName: string,
  action: 'Create' | 'Delete'
): Claim {
  const resource = fileNameOf(resourceName);
  const label = action === 'Create' ? 'create/update' : 'delete';
  return content(`${action}:${fileNameOf(feature)}/${resource}`, {
    file: `${angularSearchFolder(
      feature,
      resource
    )}/${resource}-search.actions.ts`,
    marker: new RegExp(
      `'${action} ${literal(resource.replace(/-/g, ' '))} button clicked'`
    ),
    message: `${label} of "${resourceName}" already exists in feature "${feature}"`,
  });
}

/** A page of its own folder, which also uses one key of the feature's state. */
function angularPageClaims(
  feature: string,
  folderName: string,
  key: string
): Claim[] {
  return [
    folder(`src/app/${fileNameOf(feature)}/pages/${folderName}`),
    stateKey(feature, key),
  ];
}

function propertyNameOf(name: string): string {
  const className = classNameOf(name);
  return className.charAt(0).toLowerCase() + className.slice(1);
}

function angularClaims(feature: string, page: SpecPage): Claim[] {
  const resource = page.resource as string;
  switch (page.type) {
    case 'search':
    case 'details':
      return angularPageClaims(
        feature,
        `${fileNameOf(resource)}-${page.type}`,
        page.type
      );
    case 'create-update':
      return [searchAction(feature, resource, 'Create')];
    case 'delete':
      return [searchAction(feature, resource, 'Delete')];
    default: {
      const name = page.pageName as string;
      return angularPageClaims(feature, fileNameOf(name), propertyNameOf(name));
    }
  }
}

const ROUTER = 'src/router.tsx';

/** A component the router imports, which only one page can be named after. */
function routed(key: string, component: string, message: string): Claim {
  return content(`${key}:${component}`, {
    file: ROUTER,
    marker: new RegExp(`\\bimport ${literal(component)}\\b`),
    message,
  });
}

function reactPageClaims(feature: string, name: string): Claim[] {
  return [
    folder(`src/pages/${fileNameOf(feature)}/${fileNameOf(name)}`),
    routed(
      'page',
      `${classNameOf(name)}Page`,
      `a page named "${name}" already exists`
    ),
  ];
}

function reactSearchClaims(feature: string, resource: string): Claim[] {
  const file = fileNameOf(resource);
  return [
    folder(`src/pages/${fileNameOf(feature)}/${file}-search`),
    path(
      `search:${file}`,
      `src/components/${file}/${file}-search-results-section.component.tsx`,
      `a search page for "${resource}" already exists`
    ),
  ];
}

function reactDetailsClaims(feature: string, resource: string): Claim[] {
  const base = `src/pages/${fileNameOf(feature)}`;
  const onlyOne = `feature "${feature}" can have only one details page`;
  const route = content(`details:${base}`, {
    file: ROUTER,
    marker: new RegExp(`\`\\$\\{href\\}/${literal(fileNameOf(feature))}/:id\``),
    message: onlyOne,
  });
  return [
    folder(`${base}/${fileNameOf(resource)}-details`),
    { ...route, onlyOne },
    routed(
      'details',
      `${classNameOf(resource)}DetailsPage`,
      `a details page for "${resource}" already exists`
    ),
  ];
}

/** React routes and shared folders are named after the resource or page only. */
function reactClaims(feature: string, page: SpecPage): Claim[] {
  const resource = page.resource as string;
  switch (page.type) {
    case 'search':
      return reactSearchClaims(feature, resource);
    case 'details':
      return reactDetailsClaims(feature, resource);
    default:
      return reactPageClaims(feature, page.pageName as string);
  }
}

export function claimsOf(
  family: SpecFamily,
  feature: string,
  page: SpecPage
): Claim[] {
  return family === 'angular'
    ? angularClaims(feature, page)
    : reactClaims(feature, page);
}
