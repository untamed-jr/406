import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bookEntries, books, folios, getBook, hasDrafts, wordCount } from '../../src/lib/history';

type Entry = { id: string; data: { book: string; order: number; status: 'draft' | 'approved' } };

const entry = (id: string, order: number, status: Entry['data']['status'] = 'draft'): Entry => ({
  id,
  data: { book: id.split('/')[0] ?? '', order, status },
});

describe('the history books', () => {
  it('are the three books in the design, in order', () => {
    expect(books.map((b) => b.slug)).toEqual(['burbank-lodge', 'california', 'freemasonry']);
    expect(books.map((b) => b.numeral)).toEqual(['I', 'II', 'III']);
  });

  it('finds a book by its slug and refuses an unknown one', () => {
    expect(getBook('california').title).toBe('Freemasonry in California');
    expect(() => getBook('atlantis')).toThrow(/Unknown history book/);
  });

  it('puts a book’s entries in order and leaves out other books', () => {
    const entries = [
      entry('california/02-b', 2),
      entry('freemasonry/01-a', 1),
      entry('california/01-a', 1),
    ];
    expect(bookEntries(entries, 'california').map((e) => e.id)).toEqual([
      'california/01-a',
      'california/02-b',
    ]);
  });

  it('refuses a gap or a repeat in the numbering', () => {
    expect(() =>
      bookEntries([entry('california/01', 1), entry('california/03', 3)], 'california'),
    ).toThrow(/numbered 1 to 2/);
    expect(() =>
      bookEntries([entry('california/01', 1), entry('california/x', 1)], 'california'),
    ).toThrow(/numbered 1 to 2/);
  });

  it('refuses an entry filed in another book’s folder', () => {
    const misplaced = {
      id: 'freemasonry/01',
      data: { book: 'california', order: 1, status: 'draft' as const },
    };
    expect(() => bookEntries([misplaced], 'california')).toThrow(
      /belongs in src\/content\/history\/california/,
    );
  });

  it('numbers the pages of each spread', () => {
    expect(folios(0)).toEqual([1, 2]);
    expect(folios(4)).toEqual([9, 10]);
  });

  it('knows when a book is still a draft', () => {
    expect(hasDrafts([entry('california/01', 1, 'approved')])).toBe(false);
    expect(hasDrafts([entry('california/01', 1, 'approved'), entry('california/02', 2)])).toBe(
      true,
    );
  });

  it('counts words', () => {
    expect(wordCount('  Ten of California’s first 20 governors\nwere Masons. ')).toBe(8);
    expect(wordCount('')).toBe(0);
  });
});

describe('the history text', () => {
  const root = join(import.meta.dirname, '../../src/content/history');
  const files = books.flatMap((book) =>
    readdirSync(join(root, book.slug)).map((name) => ({
      book: book.slug,
      path: join(root, book.slug, name),
    })),
  );

  it('has entries in every book', () => {
    for (const book of books)
      expect(
        files.some((f) => f.book === book.slug),
        book.slug,
      ).toBe(true);
  });

  for (const file of files) {
    const text = readFileSync(file.path, 'utf8');
    const [, frontmatter = '', body = ''] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text) ?? [];
    const name = file.path.slice(root.length + 1);

    it(`${name} is filed in its own book`, () => {
      expect(frontmatter).toMatch(new RegExp(`^book: ${file.book}$`, 'm'));
    });

    it(`${name} is one short spread of plain prose`, () => {
      // About 80 words a spread (design, section 8), with room either side.
      expect(wordCount(body)).toBeGreaterThanOrEqual(40);
      expect(wordCount(body)).toBeLessThanOrEqual(130);
      // No headings, images or raw HTML: the page lays the spread out.
      expect(body).not.toMatch(/^#|!\[|<[a-z]/m);
    });
  }
});
