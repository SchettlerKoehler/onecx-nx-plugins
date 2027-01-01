import type { CiProvider } from '@onecx/generator-utils';
export interface PresetGeneratorSchema {
  flavor: string;
  name: string;
  appPrefix?: string;
  ci?: CiProvider;
  specContent?: string;
}
