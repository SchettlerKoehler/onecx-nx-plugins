import type { CiProvider } from '@onecx/generator-utils';
export interface NgrxGeneratorSchema {
  name: string;
  appPrefix?: string;
  ci?: CiProvider;
  skipInitAngular?: boolean;
  standalone?: boolean;
  chatty?: boolean;
}
