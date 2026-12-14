import { createTree } from '@nx/devkit/testing';
import * as ts from 'typescript';
import { generateWindowMessageMock } from './window-message-mock';
import { readTreeFile } from './window-message-mock-test-helpers';

type MethodOwnership = 'inherited' | 'own';
type MediaDescriptor = 'absent' | 'configurable' | 'non-configurable';

describe('generated window event mock', () => {
  it('is shared without overwriting an existing helper', () => {
    const tree = createTree();
    generateWindowMessageMock(tree);
    const path = 'src/app/testing/window-message.mock.ts';
    expect(tree.read(path, 'utf8')).toContain(
      'export function mockWindowEvents'
    );
    tree.write(path, '// customized');
    generateWindowMessageMock(tree);
    expect(tree.read(path, 'utf8')).toBe('// customized');
  });

  it.each<[MethodOwnership, MediaDescriptor]>([
    ['inherited', 'absent'],
    ['inherited', 'configurable'],
    ['own', 'absent'],
    ['own', 'configurable'],
    ['own', 'non-configurable'],
  ])(
    'restores window descriptors (own methods: %s, matchMedia: %s)',
    (methodOwnership, mediaDescriptor) =>
      exerciseWindowMock(methodOwnership, mediaDescriptor)
  );
});

function exerciseWindowMock(
  methodOwnership: MethodOwnership,
  mediaDescriptor: MediaDescriptor
): void {
  const tree = createTree();
  generateWindowMessageMock(tree);
  const source = readTreeFile(tree, 'src/app/testing/window-message.mock.ts');
  const context = createMockWindow(methodOwnership, mediaDescriptor);
  const exports = loadWindowMock(source, context.windowObject);
  const restorers = installWindowMock(exports);
  assertWindowEvents(context.windowObject);
  assertWindowRestoration(context, exports, restorers);
}

interface WindowMockContext {
  windowObject: MockWindow;
  baseWindow: {
    addEventListener: jest.Mock;
    removeEventListener: jest.Mock;
    postMessage: jest.Mock;
  };
  methodOwnership: MethodOwnership;
  initialDescriptors: (PropertyDescriptor | undefined)[];
}

interface MockWindow {
  addEventListener: jest.Mock;
  removeEventListener: jest.Mock;
  postMessage: jest.Mock;
  matchMedia: jest.Mock;
}

function createMockWindow(
  methodOwnership: MethodOwnership,
  mediaDescriptor: MediaDescriptor
): WindowMockContext {
  const baseWindow = {
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    postMessage: jest.fn(),
  };
  const windowObject = Object.create(baseWindow) as MockWindow;
  if (methodOwnership === 'own') {
    Object.defineProperty(windowObject, 'removeEventListener', {
      value: jest.fn(),
      configurable: true,
      writable: true,
      enumerable: true,
    });
  }
  if (mediaDescriptor !== 'absent') {
    Object.defineProperty(windowObject, 'matchMedia', {
      value: jest.fn(),
      configurable: mediaDescriptor === 'configurable',
      writable: true,
    });
  }
  return {
    windowObject,
    baseWindow,
    methodOwnership,
    initialDescriptors: getWindowDescriptors(windowObject),
  };
}

function getWindowDescriptors(
  windowObject: MockWindow
): (PropertyDescriptor | undefined)[] {
  return [
    'addEventListener',
    'removeEventListener',
    'postMessage',
    'matchMedia',
  ].map((key) => Object.getOwnPropertyDescriptor(windowObject, key));
}

function loadWindowMock(
  source: string,
  mockWindow: MockWindow
): {
  mockWindowEvents: (createMock: () => () => void) => () => void;
  mockWindowMatchMedia: (matchMedia: (query: string) => unknown) => () => void;
} {
  const javascript = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports: Partial<ReturnType<typeof loadWindowMock>> = {};
  new Function('exports', 'window', 'jest', javascript)(
    exports,
    mockWindow,
    jest
  );
  const { mockWindowEvents, mockWindowMatchMedia } = exports;
  if (!mockWindowEvents || !mockWindowMatchMedia) {
    throw new Error('Missing window mock');
  }
  return { mockWindowEvents, mockWindowMatchMedia };
}

function installWindowMock(
  exports: ReturnType<typeof loadWindowMock>
): (() => void)[] {
  return [
    exports.mockWindowEvents(() => jest.fn()),
    exports.mockWindowMatchMedia(
      jest.fn((query) => ({ media: query, matches: false }))
    ),
  ];
}

function assertWindowEvents(windowObject: MockWindow): void {
  const listener = jest.fn();
  windowObject.addEventListener('message', listener);
  windowObject.postMessage({ hello: 'world' });
  expect(listener).toHaveBeenCalledWith(
    expect.objectContaining({ data: { hello: 'world' } })
  );
  const event = listener.mock.calls[0][0];
  expect(jest.isMockFunction(event.stopPropagation)).toBe(true);
  expect(jest.isMockFunction(event.stopImmediatePropagation)).toBe(true);
  windowObject.removeEventListener('message', listener);
  windowObject.postMessage('ignored');
  expect(listener).toHaveBeenCalledTimes(1);
  expect(windowObject.matchMedia('(min-width: 1px)').matches).toBe(false);
  expect(jest.isMockFunction(windowObject.matchMedia)).toBe(true);
}

function assertWindowRestoration(
  context: WindowMockContext,
  exports: ReturnType<typeof loadWindowMock>,
  restorers: (() => void)[]
): void {
  const { windowObject, baseWindow, methodOwnership, initialDescriptors } =
    context;
  restorers[1]();
  restorers[0]();
  expect(getWindowDescriptors(windowObject)).toEqual(initialDescriptors);
  expect(windowObject.addEventListener).toBe(baseWindow.addEventListener);
  expect(windowObject.removeEventListener).toBe(
    methodOwnership === 'own'
      ? initialDescriptors[1]?.value
      : baseWindow.removeEventListener
  );
  expect(windowObject.postMessage).toBe(baseWindow.postMessage);
  const restoreWithoutMedia = exports.mockWindowEvents(() => jest.fn());
  expect(Object.getOwnPropertyDescriptor(windowObject, 'matchMedia')).toEqual(
    initialDescriptors[3]
  );
  restoreWithoutMedia();
  expect(getWindowDescriptors(windowObject)).toEqual(initialDescriptors);
}
