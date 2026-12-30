/** Lower-cases and strips Vietnamese accents, so "Hàng đợi" matches "hang doi". */
export const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Whole-word search on already plain text. */
export const mentions = (haystack: string, needle: string): boolean => ` ${haystack} `.includes(` ${plain(needle)} `);
