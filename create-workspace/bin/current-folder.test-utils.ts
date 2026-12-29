import { createWorkspace } from 'create-nx-workspace';
import { createWorkspace as createReactWorkspace } from 'create-nx-workspace-react';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';

export const GENERATED = {
  'package.json': '{"name":"orders"}',
  '.editorconfig': 'root = true',
  '.gitignore': 'node_modules\ndist\n',
  '.gitattributes': 'generated attributes',
  LICENSE: 'generated license',
  'README.md': '# orders\n\n',
  'apps/orders-ui/project.json': '{"name":"orders-ui"}',
  'node_modules/tool/cli.js': 'cli',
  '.nx/workspace-data/graph.json': '{}',
};

export const nx = createWorkspace as jest.Mock;
export const reactNx = createReactWorkspace as jest.Mock;

/** The current folder of the running test. */
export let folder: string;

export const write = (root: string, files: Record<string, string>) =>
  Object.entries(files).forEach(([file, content]) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  });
export const read = (file: string) => readFileSync(join(folder, file), 'utf-8');
export const entries = () => readdirSync(folder).sort();

/** Stands for create-nx-workspace, which writes into a folder named after the workspace. */
export const generates =
  (files: Record<string, string> = GENERATED) =>
  async (_preset: string, options: { name: string }) => {
    const directory = join(process.cwd(), options.name);
    write(directory, files);
    return { directory };
  };

/** Runs every test in its own empty current folder with generating mocks. */
export function useEmptyFolder(): void {
  const originalDirectory = process.cwd();
  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    folder = realpathSync(mkdtempSync(join(tmpdir(), 'current-folder-')));
    process.chdir(folder);
    nx.mockImplementation(generates());
    reactNx.mockImplementation(generates());
  });
  afterEach(() => {
    process.chdir(originalDirectory);
    rmSync(folder, { recursive: true, force: true });
  });
}
