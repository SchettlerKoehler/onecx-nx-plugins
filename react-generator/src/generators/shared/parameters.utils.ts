import yargs = require('yargs');
import { prompt } from 'enquirer';
import * as pc from 'picocolors';

const NON_INTERACTIVE_KEY = 'non-interactive';

interface ShowRule<T> {
  showIf: (values: T) => boolean;
}
interface GeneratorParameterBasic<T> {
  key: string;
  required: 'always' | 'interactive' | 'never';
  default:
    | string
    | number
    | boolean
    | ((values: T) => string | number | boolean);
  prompt?: string;
  showRules?: ShowRule<T>[];
  showInSummary?: boolean;
  choices?: string[];
}

interface GeneratorParameterInput<T> extends GeneratorParameterBasic<T> {
  type: 'boolean' | 'text';
}

interface GeneratorParameterChoices<T> extends GeneratorParameterBasic<T> {
  type: 'select';
  choices: string[];
}

export type GeneratorParameter<T> =
  | GeneratorParameterInput<T>
  | GeneratorParameterChoices<T>;

const BOOLEANS = new Map([
  ['true', true],
  ['yes', true],
  ['false', false],
  ['no', false],
]);

function toBoolean(value: unknown): boolean {
  const result = BOOLEANS.get(String(value).trim().toLowerCase());
  if (result === undefined) {
    throw new Error(`Expected yes, no, true or false, but got "${value}".`);
  }
  return result;
}

function coerce(type: string, value: unknown): unknown {
  return type === 'boolean' ? toBoolean(value) : String(value);
}

/** `nonInteractive` is how from-spec runs a generator without prompts. */
function isNonInteractive(options: unknown, argv: object): boolean {
  return (
    options['nonInteractive'] === true ||
    String(argv['interactive']) === 'false' ||
    String(argv[NON_INTERACTIVE_KEY]) === 'true'
  );
}

/**
 * This method validates if parameters have been set through the command line interface.
 * If not, it checks whether they are required and if so, prompts the user for input.
 * If they are not required, the default values are used.
 * @returns dict with all parameters
 */
async function processParams<T>(
  parameters: GeneratorParameter<T>[],
  options: T
): Promise<T> {
  const { hideBin } = require('yargs/helpers');
  const argv = yargs(hideBin(process.argv)).argv;

  const nonInteractive = isNonInteractive(options, argv);

  const parameterValues = Object.assign({}, options);
  const interactiveParameters: GeneratorParameter<T>[] = [];

  for (const parameter of parameters) {
    // Nx passes parsed options; flags without a schema entry stay strings
    const provided = options[parameter.key] ?? argv[parameter.key];
    if (provided != null) {
      parameterValues[parameter.key] = coerce(parameter.type, provided);
    } else if (typeof parameter.default == 'function') {
      parameterValues[parameter.key] = parameter.default(parameterValues);
    } else {
      parameterValues[parameter.key] = parameter.default;
    }

    if (argv[parameter.key] != null || parameter.required == 'never') {
      continue;
    }
    if (!nonInteractive) {
      interactiveParameters.push(parameter);
    } else if (parameter.required == 'always' && provided == null) {
      throw new Error(`Missing required option --${parameter.key}`);
    }
  }

  let showSummary = false;
  for (const parameter of interactiveParameters) {
    // First filter interactive by rules
    const hidden = parameter.showRules?.some(
      (rule) => !rule.showIf(parameterValues)
    );
    if (hidden) continue;
    const result = await ask(parameter, parameterValues[parameter.key]);
    Object.assign(parameterValues, result);
    showSummary = showSummary || parameter.showInSummary;
  }

  if (showSummary) {
    await confirmSummary(parameters, parameterValues);
  }

  return parameterValues as T;
}

const PROMPT_TYPES = { boolean: 'confirm', text: 'text', select: 'select' };

/** Asks for one parameter, with its default preselected. */
function ask<T>(
  parameter: GeneratorParameter<T>,
  defaultValue: unknown
): Promise<object> {
  return prompt({
    type: PROMPT_TYPES[parameter.type],
    name: parameter.key,
    message: parameter.prompt,
    initial: defaultValue,
    choices: parameter.choices,
  } as Parameters<typeof prompt>[0]);
}

function printSummary<T>(parameters: GeneratorParameter<T>[], values: T): void {
  console.log(pc.bold(' *** Summary ***'));
  for (const parameter of parameters) {
    console.log(pc.bold(parameter.key) + ': ' + values[parameter.key]);
  }
}

async function editInputs<T>(
  parameters: GeneratorParameter<T>[],
  values: T
): Promise<void> {
  const result = await prompt({
    type: 'form',
    name: 'data',
    message: 'Edit your input:',
    choices: parameters.map((p) => ({
      name: p.key,
      message: p.prompt,
      initial: `${values[p.key]}`,
    })),
  });
  for (const parameter of parameters) {
    values[parameter.key] = coerce(
      parameter.type,
      result['data'][parameter.key]
    );
  }
}

/** Shows the inputs and lets the user edit them until they are accepted. */
async function confirmSummary<T>(
  parameters: GeneratorParameter<T>[],
  values: T
): Promise<void> {
  const summarized = parameters.filter((p) => p.showInSummary);
  for (;;) {
    printSummary(summarized, values);
    const confirm = await prompt({
      type: 'confirm',
      name: 'adapt',
      message: 'Do you need to adapt your inputs?',
    });
    if (!confirm['adapt']) {
      return;
    }
    await editInputs(summarized, values);
  }
}

export default processParams;
