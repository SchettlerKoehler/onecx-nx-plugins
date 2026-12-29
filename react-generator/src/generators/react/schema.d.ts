import type { CiProvider } from '@onecx/generator-utils';
export interface ReactGeneratorSchema {
  name: string;
  appPrefix?: string;
  ci?: CiProvider;
  chatty?: boolean;
  styles?: 'primeflex' | 'tailwind';
  aiTool?: 'none' | 'copilot';
  stateManagement?: 'none' | 'zustand';
}
