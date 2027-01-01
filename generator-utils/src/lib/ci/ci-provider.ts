export const CI_PROVIDERS = ['none', 'github', 'gitlab'] as const;

export type CiProvider = (typeof CI_PROVIDERS)[number];

/**
 * Reads the `ci` option of an app generator; a missing value means `none`.
 * Call it before the generator writes anything.
 */
export function parseCiProvider(value: unknown): CiProvider {
  const provider = CI_PROVIDERS.find((known) => known === (value ?? 'none'));
  if (!provider) {
    throw new Error(
      `Invalid value "${value}" for ci. Use one of: ${CI_PROVIDERS.join(', ')}.`
    );
  }
  return provider;
}
