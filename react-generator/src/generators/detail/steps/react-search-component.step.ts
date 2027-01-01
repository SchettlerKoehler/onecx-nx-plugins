import { generateFiles, joinPathFragments, Tree, names } from '@nx/devkit';

import { GeneratorStep } from '../../shared/generator.utils';
import { replaceOrAnnotate } from '../../shared/replacePlaceholder';
import { DetailsGeneratorSchema } from '../schema';

interface SearchPage {
  resourceClassName: string;
  resourceFileName: string;
  /** Arguments of `navigate` that open the details of `item`. */
  target: string;
}

interface Change {
  /** Present once the change has been made. */
  marker: string;
  goal: string;
  find: string | RegExp;
  replaceWith: string;
}

/** Makes `navigate` available in the page. */
function navigationChanges(page: SearchPage): Change[] {
  const resource = page.resourceClassName;
  const component = `${resource}SearchPage`;
  return [
    {
      marker: 'useNavigate',
      goal: `Add useNavigate import to ${component}`,
      find: /import\s*\{\s*useTranslation\s*\}\s*from\s*['"]react-i18next['"];?/,
      replaceWith:
        "import { useTranslation } from 'react-i18next';\nimport { useNavigate } from 'react-router';",
    },
    {
      marker: 'const navigate = useNavigate()',
      goal: `Add navigate const to ${component}`,
      find: /const\s*\{\s*t\s*\}\s*=\s*useTranslation\(\);?/,
      replaceWith:
        'const { t } = useTranslation();\n  const navigate = useNavigate();',
    },
  ];
}

/** Imports the row type that the view handler takes. */
function rowTypeChanges(page: SearchPage): Change[] {
  const resource = page.resourceClassName;
  const component = `${resource}SearchPage`;
  const file = page.resourceFileName;
  return [
    {
      marker: `type ${resource}SearchRow`,
      goal: `Add ${resource}SearchRow type import to ${component}`,
      // a regex, so that formatting differences don't break generation
      find: new RegExp(
        `import\\s*\\{([^}]*)\\}\\s*from\\s*['"]\\./${file}-search\\.types['"];?`
      ),
      replaceWith: `import {$1, type ${resource}SearchRow } from './${file}-search.types';`,
    },
  ];
}

/** Adds the view handler and passes it to the results. */
function viewChanges(page: SearchPage): Change[] {
  const resource = page.resourceClassName;
  const component = `${resource}SearchPage`;
  const handler = `const handleViewItem = (item: ${resource}SearchRow) => {
    navigate(${page.target});
  };

  const handleReset = () => {`;
  return [
    {
      marker: 'const handleViewItem =',
      goal: `Add view handler to ${component}`,
      find: 'const handleReset = () => {',
      replaceWith: handler,
    },
    {
      marker: 'onViewItem={handleViewItem}',
      goal: `Add onViewItem prop to ${resource}SearchResultsSection`,
      find: 'results={results}',
      replaceWith: 'onViewItem={handleViewItem}\n            results={results}',
    },
  ];
}

/** What makes the rows of a search page open the details, in this order. */
const changes = (page: SearchPage): Change[] => [
  ...navigationChanges(page),
  ...rowTypeChanges(page),
  ...viewChanges(page),
];

export class ReactSearchComponentStep
  implements GeneratorStep<DetailsGeneratorSchema>
{
  process(tree: Tree, options: DetailsGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const resourceClassName = names(options.resource).className;
    const filePath = `src/pages/${featureFileName}/${resourceFileName}-search/${resourceFileName}-search.page.tsx`;
    const contains = (text: string) =>
      String(tree.read(filePath, 'utf8')).includes(text);
    // A search with its own route sits one level below the feature
    const ownPath = `${featureFileName}/${resourceFileName}-search`;
    const ownRoute = tree
      .read('src/router.tsx', 'utf8')
      ?.includes(`/${ownPath}\``);
    const target = ownRoute
      ? "`../${item.id}`, { relative: 'path' }"
      : '`./${item.id}`';

    changes({ resourceClassName, resourceFileName, target })
      .filter((change) => !contains(change.marker))
      .forEach((change) => replaceOrAnnotate(tree, filePath, change));

    if (
      contains('onViewItem={handleViewItem}') &&
      contains('handleViewItem =')
    ) {
      generateFiles(
        tree,
        joinPathFragments(__dirname, '../files-search'),
        '.',
        {
          featureFileName,
          resourceFileName,
          resourceClassName,
          searchPath: ownRoute ? ownPath : featureFileName,
        }
      );
    }
  }

  getTitle(): string {
    return 'Adapting React Search Component (details)';
  }
}
