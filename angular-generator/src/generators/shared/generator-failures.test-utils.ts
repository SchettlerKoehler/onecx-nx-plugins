import { joinPathFragments, Tree, visitNotIgnoredFiles } from '@nx/devkit';
import { posix } from 'path';
import { parse } from 'yaml';
import type { CreateUpdateGeneratorSchema } from '../create-update/schema';
import type { DetailsGeneratorSchema } from '../details/schema';
import type { FeatureGeneratorSchema } from '../feature/schema';
import type { SearchGeneratorSchema } from '../search/schema';

export function featureOptions(name: string): FeatureGeneratorSchema {
  return { name, existStrategy: 'skip' } as FeatureGeneratorSchema;
}

/** What the command line passes; every other option has a default. */
export function searchOptions(featureName: string, resource: string) {
  return { featureName, resource } as SearchGeneratorSchema &
    DetailsGeneratorSchema &
    CreateUpdateGeneratorSchema;
}

export function snapshot(tree: Tree): Record<string, string> {
  const files: Record<string, string> = {};
  visitNotIgnoredFiles(tree, '', (path) => {
    files[path] = tree.read(path, 'utf8') ?? '';
  });
  return files;
}

export function entitySchema(tree: Tree, resource: string): unknown {
  const contract = tree.read('src/assets/api/openapi-bff.yaml', 'utf8') ?? '';
  return parse(contract).components.schemas[resource];
}

export function filesWithGeneratorFailure(tree: Tree): string[] {
  return Object.entries(snapshot(tree))
    .filter(([, content]) => content.includes('Generator Failure occurred!'))
    .map(([path]) => path);
}

/** Imports of app files that point to nothing; generated API code is excluded. */
export function brokenImports(tree: Tree): string[] {
  return Object.entries(snapshot(tree))
    .filter(([path]) => path.startsWith('src/') && path.endsWith('.ts'))
    .flatMap(([path, content]) =>
      localImports(content)
        .filter((target) => !resolves(tree, path, target))
        .map((target) => `${path}: ${target}`)
    );
}

function localImports(content: string): string[] {
  return [...content.matchAll(/from\s+['"]((?:\.|src\/)[^'"]*)['"]/g)]
    .map((match) => match[1])
    .filter((target) => !target.includes('shared/generated'));
}

function resolves(tree: Tree, importer: string, target: string): boolean {
  const base = target.startsWith('src/')
    ? target
    : posix.normalize(joinPathFragments(posix.dirname(importer), target));
  return ['.ts', '/index.ts', ''].some((end) => tree.isFile(base + end));
}
