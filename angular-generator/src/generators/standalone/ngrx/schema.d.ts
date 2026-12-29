import type { CiProvider } from '@onecx/generator-utils';
export interface NGRXStandaloneGeneratorSchema {
  name: string;
  appPrefix?: string;
  ci?: CiProvider;
  standalone?: boolean;
}
