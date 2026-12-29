import { prompt } from 'enquirer';
import * as pc from 'picocolors';

export interface GeneratorParameter<T> {
  key: string;
  type: 'boolean' | 'text' | 'number' | 'select';
  required: 'always' | 'interactive' | 'never';
  default:
    | string
    | number
    | boolean
    | ((values: T) => string | number | boolean);
  prompt?: string;
  showRules?: { showIf: (values: T) => boolean }[];
  showInSummary?: boolean;
  /** The options of a `select` parameter. */
  choices?: string[];
}

type Values = Record<string, unknown>;

/**
 * Completes the options of a generator. Nx has already parsed the command line
 * according to the schema, so a value that is set wins over defaults and prompts.
 * Without a terminal to prompt on, a missing `always` parameter is an error.
 * @returns the options with every parameter set
 */
async function processParams<T>(
  parameters: GeneratorParameter<T>[],
  options: T
): Promise<T> {
  const values = { ...options } as Values;
  const missing = parameters.filter((p) => values[p.key] === undefined);
  for (const parameter of missing) {
    values[parameter.key] = defaultOf(parameter, values as T);
  }
  const open = missing.filter((p) => p.required !== 'never');

  if (!canPrompt(options as Values)) {
    assertNoneRequired(open);
    return values as T;
  }
  if (await askFor(open, values)) {
    await reviewSummary(parameters, values);
  }
  return values as T;
}

function defaultOf<T>(parameter: GeneratorParameter<T>, values: T): unknown {
  return typeof parameter.default === 'function'
    ? parameter.default(values)
    : parameter.default;
}

/** `--no-interactive` reaches generators only as the environment variable of Nx. */
function canPrompt(options: Values): boolean {
  const declined =
    options['interactive'] === false ||
    options['nonInteractive'] === true ||
    options['non-interactive'] === true ||
    process.env['NX_INTERACTIVE'] === 'false';
  return !declined && Boolean(process.stdin.isTTY);
}

function assertNoneRequired<T>(parameters: GeneratorParameter<T>[]): void {
  const required = parameters.filter((p) => p.required === 'always');
  if (required.length > 0) {
    const flags = required.map((p) => `--${p.key}`).join(', ');
    throw new Error(`Missing required option(s): ${flags}`);
  }
}

/** Prompts for each visible parameter and tells whether a summary is due. */
async function askFor<T>(
  parameters: GeneratorParameter<T>[],
  values: Values
): Promise<boolean> {
  let showSummary = false;
  for (const parameter of parameters) {
    const hidden = parameter.showRules?.some((r) => !r.showIf(values as T));
    if (hidden) continue;
    Object.assign(values, await ask(parameter, values[parameter.key]));
    showSummary = showSummary || Boolean(parameter.showInSummary);
  }
  return showSummary;
}

function ask<T>(
  parameter: GeneratorParameter<T>,
  initial: unknown
): Promise<Values> {
  const question = { name: parameter.key, message: parameter.prompt };
  if (parameter.type === 'boolean') {
    return prompt({ ...question, type: 'confirm' });
  }
  if (parameter.type === 'select') {
    return prompt({
      ...question,
      type: 'select',
      choices: parameter.choices ?? [],
    });
  }
  return prompt({
    ...question,
    type: parameter.type,
    initial: initial as string,
  });
}

async function reviewSummary<T>(
  parameters: GeneratorParameter<T>[],
  values: Values
): Promise<void> {
  const shown = parameters.filter((p) => p.showInSummary);
  printSummary(shown, values);
  const confirm = await prompt({
    type: 'confirm',
    name: 'adapt',
    message: 'Do you need to adapt your inputs?',
  });
  if (!confirm['adapt']) return;
  await editValues(shown, values);
  await reviewSummary(parameters, values);
}

function printSummary<T>(shown: GeneratorParameter<T>[], values: Values): void {
  console.log(pc.bold(' *** Summary ***'));
  for (const parameter of shown) {
    console.log(pc.bold(parameter.key) + ': ' + values[parameter.key]);
  }
}

async function editValues<T>(
  shown: GeneratorParameter<T>[],
  values: Values
): Promise<void> {
  const result = await prompt({
    type: 'form',
    name: 'data',
    message: 'Edit your input:',
    choices: shown.map((p) => ({
      name: p.key,
      message: p.prompt,
      initial: `${values[p.key]}`,
    })),
  });
  for (const parameter of shown) {
    values[parameter.key] = typed(parameter, result['data'][parameter.key]);
  }
}

/** The form returns text, so booleans and numbers get their type back. */
function typed<T>(parameter: GeneratorParameter<T>, value: unknown): unknown {
  if (typeof value !== 'string') return value;
  if (parameter.type === 'number') return Number(value);
  const flag = value.toLowerCase();
  const isFlag = flag === 'true' || flag === 'false';
  return parameter.type === 'boolean' && isFlag ? flag === 'true' : value;
}

export default processParams;
