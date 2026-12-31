/** One application of the mutation workflow: how it is created and what is generated in it. */
export interface MutationApp {
  flavor: string;
  /** Options of `create-workspace`. */
  options: string[];
  /** Generator calls, in order: the generator and its arguments. */
  generators: string[][];
}

const react = (generator: string, ...args: string[]) => [
  `@onecx/react-generator:${generator}`,
  ...args,
];

const angular = (generator: string, ...args: string[]) => [
  `@onecx/angular-generator:${generator}`,
  ...args,
];

/** The feature and pages of one resource; `details` holds the options of the details page. */
const pages = (feature: string, ...details: string[]) => [
  angular('feature', feature),
  angular('search', feature),
  angular('details', feature, ...details),
];

const crud = (feature: string) => [
  ...pages(feature, '--editMode=true', '--allowDelete=true'),
  angular('create-update', feature),
  angular('delete', feature),
  angular('ngrx-page', feature, '--pageName=Summary', '--pageTitle=Summary'),
];

const page = (feature: string) =>
  react('react-page', feature, '--pageName=Summary', '--pageTitle=Summary');

/**
 * Together the apps hold every variant of every generator. The name of an app is
 * an entry of the matrix in `.github/workflows/mutation-apps.yml`.
 */
export const MUTATION_APPS: Record<string, MutationApp> = {
  angular: { flavor: 'angular', options: [], generators: [] },
  'angular-ngrx': {
    flavor: 'ngrx',
    options: [],
    generators: crud('book'),
  },
  'angular-standalone': {
    flavor: 'standalone-ngrx',
    options: [],
    generators: crud('car'),
  },
  'angular-variants': {
    flavor: 'ngrx',
    options: [],
    generators: [
      ...pages('bus'),
      ...pages('van', '--editMode=true'),
      ...pages('cab', '--allowDelete=true'),
      // a search added after the details page
      angular('feature', 'bike'),
      angular('details', 'bike'),
      angular('search', 'bike'),
    ],
  },
  'react-crud': {
    flavor: 'react',
    options: [],
    generators: [
      react('react-feature', 'book'),
      react('react-search', 'book'),
      react('react-details', 'book', '--editMode=true', '--allowDelete=true'),
      page('book'),
    ],
  },
  'react-edit': {
    flavor: 'react',
    options: ['--styles=tailwind', '--stateManagement=zustand'],
    generators: [
      // the page takes the start view, so the search gets its own route
      react('react-feature', 'car'),
      page('car'),
      react('react-search', 'car'),
      react('react-details', 'car', '--editMode=true'),
      react('react-feature', 'van'),
      react('react-details', 'van', '--allowDelete=true'),
    ],
  },
  'react-read': {
    flavor: 'react',
    options: ['--aiTool=copilot'],
    generators: [
      react('react-feature', 'bus'),
      react('react-search', 'bus'),
      react('react-details', 'bus'),
      // a search added after the details page
      react('react-feature', 'cab'),
      react('react-details', 'cab'),
      react('react-search', 'cab'),
    ],
  },
};
