/** Which generator package a spec is for. */
export type SpecFamily = 'angular' | 'react';

export interface SpecPage {
  type: string;
  resource?: string;
  pageName?: string;
  /** The other options of the page generator. */
  [option: string]: unknown;
}

export interface SpecFeature {
  name: string;
  resource: string;
  /** Whether the app already has the feature. */
  exists?: boolean;
  pages: SpecPage[];
}

export interface SpecApp {
  flavor: string;
  directory?: '.';
  ci?: 'none' | 'github' | 'gitlab';
  appPrefix?: string;
  styles?: 'primeflex' | 'tailwind';
  aiTool?: 'none' | 'copilot';
  stateManagement?: 'none' | 'zustand';
}

export interface Spec {
  version: 1;
  app?: SpecApp;
  features: SpecFeature[];
}

/** What the checks read of an existing app; an Nx `Tree` fits. */
export interface SpecWorkspace {
  exists(path: string): boolean;
  read(path: string, encoding: 'utf-8'): string | null;
  children(path: string): string[];
}

export type SpecMode =
  /** For create-workspace; the workspace is given once the app is written. */
  | { mode: 'new-app'; workspace?: SpecWorkspace }
  | { mode: 'existing-app'; family: SpecFamily; workspace?: SpecWorkspace };
