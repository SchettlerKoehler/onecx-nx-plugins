/**
 * The spellings Nx derives from a name, without depending on @nx/devkit:
 * create-workspace reads specs before there is a workspace.
 */
export function fileNameOf(name: string): string {
  return name
    .replace(/([a-z\d])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/(?!^[_])[ _]/g, '-');
}

export function classNameOf(name: string): string {
  const camel = name.replace(
    /([^a-zA-Z0-9])+(.)?/g,
    (_match, _separator, character?: string) =>
      character ? character.toUpperCase() : ''
  );
  return camel.charAt(0).toUpperCase() + camel.slice(1);
}
