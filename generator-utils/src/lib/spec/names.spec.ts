import { names } from '@nx/devkit';
import { classNameOf, fileNameOf } from './names';

describe('names', () => {
  it.each([
    'order',
    'Order',
    'orderItem',
    'order-item',
    'order_item',
    'a1B',
    'a-',
  ])('given %s, then it is spelled like Nx does it', (name) => {
    expect(fileNameOf(name)).toBe(names(name).fileName);
    expect(classNameOf(name)).toBe(names(name).className);
  });
});
