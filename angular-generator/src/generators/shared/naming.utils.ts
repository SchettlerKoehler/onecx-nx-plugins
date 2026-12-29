/**
 * Pluralizes a word by adding 's' if it doesn't already end with 's'
 * @param name - Word to pluralize (e.g. "Book", "Category")
 * @returns Pluralized word (e.g. "Books", "Categories")
 */
export function pluralize(name: string): string {
  return /s$/i.test(name) ? name : name + 's';
}
