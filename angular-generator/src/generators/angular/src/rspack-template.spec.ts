/** @jest-environment node */
import { loadRspackConfig } from './rspack-template.spec-helpers';

describe('Rspack configuration template', () => {
  it.each([
    [false, 'none'],
    [true, 'all'],
  ])('configures production=%s', async (production, outputHashing) => {
    const { configModule, createConfig, merge, Plugin, rule } =
      await loadRspackConfig();
    const result = await configModule.exports({ production });
    const options = createConfig.mock.calls[0][0].options;
    expect(options).toMatchObject({
      optimization: production,
      sourceMap: !production,
      outputHashing,
      outputPath: { base: 'dist/example-ui', browser: '.' },
    });
    expect(options.budgets).toHaveLength(production ? 2 : 0);
    expect(options.fileReplacements).toHaveLength(production ? 1 : 0);
    expect(merge.mock.calls[0][1].plugins).toEqual([
      expect.any(Plugin),
      expect.objectContaining({
        options: { ngDevMode: JSON.stringify(!production) },
      }),
      expect.any(Plugin),
    ]);
    expect(result).toHaveProperty('module.rules', [rule]);
    options.assets.push('modified');
    await configModule.exports({ production });
    expect(createConfig.mock.calls[1][0].options.assets).not.toContain(
      'modified'
    );
  });
});
