import { readFileSync } from 'node:fs';

/** Lines of a section of the user's text, 'name: line'. */
export const specLines = (head: string): string[] => {
  const all = readFileSync(new URL('./fixtures/stage03-lines.txt', import.meta.url), 'utf8').trim().split('\n'), i = all.findIndex((l) => l.startsWith('## ') && l.includes(head));
  const n = all.slice(i + 1).findIndex((l) => l.startsWith('## '));
  return all.slice(i + 1, n < 0 ? undefined : i + 1 + n);
};
