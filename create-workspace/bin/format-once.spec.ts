/** @jest-environment node */
import { createWorkspace } from 'create-nx-workspace';
import { main } from './create';

jest.mock('create-nx-workspace', () => ({ createWorkspace: jest.fn() }));
jest.mock('child_process', () => ({ execFileSync: jest.fn() }));

describe('formatting of a new workspace', () => {
  const originalSkipFormat = process.env['NX_SKIP_FORMAT'];

  afterEach(() => {
    if (originalSkipFormat === undefined) delete process.env['NX_SKIP_FORMAT'];
    else process.env['NX_SKIP_FORMAT'] = originalSkipFormat;
  });

  it('given a new workspace, when it is created, then the final format pass of create-nx-workspace is skipped', async () => {
    delete process.env['NX_SKIP_FORMAT'];
    let skipFormat: string | undefined;
    jest.mocked(createWorkspace).mockImplementation(async () => {
      skipFormat = process.env['NX_SKIP_FORMAT'];
      return { directory: '/generated/orders' } as Awaited<
        ReturnType<typeof createWorkspace>
      >;
    });

    await main(['ngrx', 'orders']);

    expect(skipFormat).toBe('true');
  });
});
