import type { CiProvider } from '@onecx/generator-utils';
export interface AngularGeneratorSchema {
  name: string;
  appPrefix?: string;
  ci?: CiProvider;
  standalone?: boolean;
  chatty?: boolean;
}
