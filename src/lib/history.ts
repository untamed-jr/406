/**
 * The lodge's three history books (design, section 2). The list is fixed here,
 * not read from whichever entries exist, so a book with no entries still has a
 * page and a mistyped book name fails the build.
 *
 * Each book is a set of entries in src/content/history/<slug>/, one Markdown
 * file per spread, numbered from 1 with `order`.
 */
export const books = [
  {
    slug: 'burbank-lodge',
    numeral: 'I',
    title: 'Burbank Lodge No. 406',
    years: '1908 to today',
    description: 'How Burbank Lodge No. 406 began in 1909, from the lodge’s own account.',
    /** Shown under the entries while the book is still being written. */
    note: 'This book is being written with the lodge. Its next entries will come from the lodge’s minute books and the Grand Lodge’s records.',
  },
  {
    slug: 'california',
    numeral: 'II',
    title: 'Freemasonry in California',
    years: '1833 to today',
    description:
      'Freemasonry in California from the Gold Rush to today, in twelve short entries with their sources.',
    note: undefined,
  },
  {
    slug: 'freemasonry',
    numeral: 'III',
    title: 'Freemasonry',
    years: 'The Middle Ages to today',
    description:
      'The history of Freemasonry from the medieval stonemasons to today, in twelve short entries with their sources.',
    note: undefined,
  },
] as const;

export type Book = (typeof books)[number];
export type BookSlug = Book['slug'];

export const bookSlugs = books.map((book) => book.slug) as [BookSlug, ...BookSlug[]];

export function getBook(slug: string): Book {
  const book = books.find((b) => b.slug === slug);
  if (!book) throw new Error(`Unknown history book: ${slug}`);
  return book;
}

type Entry = { id: string; data: { book: string; order: number } };

/**
 * One book's entries in reading order. Throws, failing the build, when an entry
 * is filed in another book's folder or the numbering has a gap or a repeat.
 */
export function bookEntries<T extends Entry>(entries: readonly T[], slug: BookSlug): T[] {
  const own = entries.filter((e) => e.data.book === slug || e.id.startsWith(`${slug}/`));
  for (const e of own) {
    if (e.data.book !== slug || !e.id.startsWith(`${slug}/`)) {
      throw new Error(`History entry ${e.id} belongs in src/content/history/${e.data.book}/`);
    }
  }
  const sorted = [...own].sort((a, b) => a.data.order - b.data.order);
  sorted.forEach((e, i) => {
    if (e.data.order !== i + 1) {
      throw new Error(
        `The ${slug} entries must be numbered 1 to ${sorted.length}; ${e.id} is ${e.data.order}`,
      );
    }
  });
  return sorted;
}

/** The two page numbers of the spread at this index (0-based). */
export function folios(index: number): [number, number] {
  return [index * 2 + 1, index * 2 + 2];
}

export function hasDrafts(entries: readonly { data: { status: 'draft' | 'approved' } }[]): boolean {
  return entries.some((e) => e.data.status === 'draft');
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
