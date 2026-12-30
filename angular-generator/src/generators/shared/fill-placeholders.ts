/** Fills the `{{name}}` placeholders of a code template; unknown names become empty. */
export function fillPlaceholders<T extends object>(
  template: string,
  context: T
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) =>
    String(context[key as keyof T] ?? '')
  );
}
