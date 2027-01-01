import { prompt } from 'enquirer';
import processParams, { GeneratorParameter } from './parameters.utils';

jest.mock('enquirer', () => ({ prompt: jest.fn() }));

interface Options {
  customize?: boolean;
  resource?: string;
  size?: number;
  kind?: string;
  note?: string;
  interactive?: boolean;
  nonInteractive?: boolean;
  'non-interactive'?: boolean;
}

const customize: GeneratorParameter<Options> = {
  key: 'customize',
  type: 'boolean',
  required: 'interactive',
  default: false,
  prompt: 'Customize?',
  showInSummary: true,
};
const resource: GeneratorParameter<Options> = {
  key: 'resource',
  type: 'text',
  required: 'interactive',
  default: () => 'Book',
  prompt: 'Resource?',
  showInSummary: true,
  showRules: [{ showIf: (values) => Boolean(values.customize) }],
};
const size: GeneratorParameter<Options> = {
  key: 'size',
  type: 'number',
  required: 'interactive',
  default: 1,
  showInSummary: true,
};
const kind: GeneratorParameter<Options> = {
  key: 'kind',
  type: 'select',
  required: 'interactive',
  default: 'a',
  choices: ['a', 'b'],
};
const note: GeneratorParameter<Options> = {
  key: 'note',
  type: 'text',
  required: 'never',
  default: 'none',
};

const answers = jest.mocked(prompt);

function answer(...values: Record<string, unknown>[]): void {
  values.forEach((value) => answers.mockResolvedValueOnce(value));
}

const terminal = Object.getOwnPropertyDescriptor(process.stdin, 'isTTY');
const nxInteractive = process.env['NX_INTERACTIVE'];

function setTerminal(terminalState: { isTTY: boolean }): void {
  Object.defineProperty(process.stdin, 'isTTY', {
    configurable: true,
    value: terminalState.isTTY,
  });
}

beforeEach(() => {
  answers.mockReset();
  delete process.env['NX_INTERACTIVE'];
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  if (terminal) Object.defineProperty(process.stdin, 'isTTY', terminal);
  else delete (process.stdin as { isTTY?: boolean }).isTTY;
  if (nxInteractive === undefined) delete process.env['NX_INTERACTIVE'];
  else process.env['NX_INTERACTIVE'] = nxInteractive;
  jest.restoreAllMocks();
});

describe('given no terminal', () => {
  beforeEach(() => setTerminal({ isTTY: false }));

  it('when options are missing, then static and computed defaults are applied without prompting', async () => {
    const result = await processParams<Options>(
      [customize, resource, note],
      {}
    );

    expect(result).toEqual({
      customize: false,
      resource: 'Book',
      note: 'none',
    });
    expect(answers).not.toHaveBeenCalled();
  });

  it('when options are set, then they win over the defaults', async () => {
    const result = await processParams<Options>([resource], {
      resource: 'Author',
    });

    expect(result).toEqual({ resource: 'Author' });
  });

  it('when a required option has no value, then it is named in the error', async () => {
    const processing = processParams<Options>(
      [
        { ...resource, required: 'always' },
        { ...size, required: 'always' },
      ],
      {}
    );

    await expect(processing).rejects.toThrow(
      'Missing required option(s): --resource, --size'
    );
  });
});

describe('given a terminal', () => {
  beforeEach(() => setTerminal({ isTTY: true }));

  it.each<[string, Options]>([
    ['interactive is false', { interactive: false }],
    ['nonInteractive is set', { nonInteractive: true }],
    ['non-interactive is set', { 'non-interactive': true }],
  ])('when %s, then nothing is asked', async (_name, options) => {
    await processParams<Options>([customize], options);

    expect(answers).not.toHaveBeenCalled();
  });

  it('when Nx declines interaction, then nothing is asked', async () => {
    process.env['NX_INTERACTIVE'] = 'false';

    await processParams<Options>([customize], {});

    expect(answers).not.toHaveBeenCalled();
  });

  it('when a parameter is hidden by its rule, then only the visible ones are asked', async () => {
    answer({ customize: false }, { adapt: false });

    const result = await processParams<Options>([customize, resource], {});

    expect(result).toEqual({ customize: false, resource: 'Book' });
    expect(answers).toHaveBeenCalledTimes(2);
  });

  it('when each type is asked, then confirm, select and input questions are shown', async () => {
    answer({ customize: true }, { resource: 'Author' }, { kind: 'b' });
    answer({ adapt: false });

    const result = await processParams<Options>(
      [customize, resource, kind],
      {}
    );

    expect(result).toEqual({ customize: true, resource: 'Author', kind: 'b' });
    expect(answers.mock.calls.map(([question]) => question)).toEqual([
      expect.objectContaining({ name: 'customize', type: 'confirm' }),
      expect.objectContaining({
        name: 'resource',
        type: 'text',
        initial: 'Book',
      }),
      expect.objectContaining({
        name: 'kind',
        type: 'select',
        choices: ['a', 'b'],
      }),
      expect.objectContaining({ name: 'adapt' }),
    ]);
  });

  it('when a select has no choices, then it is asked with an empty list', async () => {
    answer({ kind: 'a' });

    await processParams<Options>([{ ...kind, choices: undefined }], {});

    expect(answers).toHaveBeenCalledWith(
      expect.objectContaining({ choices: [] })
    );
  });

  it('when no asked parameter belongs to the summary, then none is reviewed', async () => {
    answer({ kind: 'b' });

    await processParams<Options>([kind], {});

    expect(answers).toHaveBeenCalledTimes(1);
  });

  it('when the summary is edited, then the form text gets the type of its parameter back', async () => {
    answer({ customize: true }, { resource: 'Author' }, { size: 2 });
    answer({ adapt: true });
    answer({ data: { customize: 'False', resource: 'true', size: '7' } });
    answer({ adapt: false });

    const result = await processParams<Options>(
      [customize, resource, size],
      {}
    );

    expect(result).toEqual({ customize: false, resource: 'true', size: 7 });
  });

  it('when the form returns typed or unknown values, then they are kept as entered', async () => {
    answer({ customize: true }, { resource: 'Author' });
    answer({ adapt: true });
    answer({ data: { customize: 'maybe', resource: 3 } });
    answer({ adapt: false });

    const result = await processParams<Options>([customize, resource], {});

    expect(result).toEqual({ customize: 'maybe', resource: 3 });
  });
});
