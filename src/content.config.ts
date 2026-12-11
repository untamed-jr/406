import { defineCollection, reference } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { bookSlugs } from './lib/history';

/**
 * Public events, one Markdown file each in src/content/events/. Only events
 * that are open to the public belong here: members-only events never go on
 * the public site. The body holds the details; everything on the flyer must
 * also be written out in the fields or body, so no one has to read an image.
 */
const events = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/events' }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string().min(3),
        /** With the UTC offset, e.g. 2027-01-16T18:00:00-08:00. */
        start: z.coerce.date(),
        end: z.coerce.date().optional(),
        /** Leave out when the event is at the lodge. */
        location: z.string().optional(),
        /** All-in price, paid at the door. Leave out for free events. */
        price: z.string().optional(),
        summary: z.string().min(10).max(200),
        flyer: z.object({ src: image(), alt: z.string().min(10) }).optional(),
        /** Written after the event, for the past events page. */
        recap: z.string().min(40).max(700).optional(),
        /**
         * Photos for the past events page. Only photos an officer of the lodge
         * has approved for the website (see the photo policy). The page serves
         * re-encoded copies, which carry no location data.
         */
        photos: z
          .array(z.object({ src: image(), alt: z.string().min(10) }))
          .max(12)
          .optional(),
      })
      .refine((e) => !e.end || e.end > e.start, { message: 'end must be after start' }),
});

/**
 * Sources cited by the history books, one entry each in
 * src/content/history-sources.json. Only the citation is kept here: title,
 * author, publisher and link. Quotations stay in the private research notes.
 */
const historySources = defineCollection({
  loader: file('src/content/history-sources.json'),
  schema: z.object({
    title: z.string().min(3),
    author: z.string().optional(),
    publisher: z.string().min(3),
    /** The year it was published, when the source gives one. */
    year: z.number().int().min(1300).max(2100).optional(),
    url: z.url().startsWith('https://'),
    /** The language of the title, when it is not English (e.g. "es"). */
    lang: z.string().length(2).optional(),
  }),
});

/**
 * History book entries, one Markdown file per spread in
 * src/content/history/<book>/. Every entry cites at least one source, and stays
 * a draft until the lodge approves it.
 */
const history = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/history' }),
  schema: z.object({
    book: z.enum(bookSlugs),
    order: z.number().int().min(1),
    title: z.string().min(3).max(60),
    /** As shown in the register, e.g. "1850" or "1851–1858". */
    years: z.string().min(4).max(30),
    status: z.enum(['draft', 'approved']),
    sources: z.array(reference('historySources')).min(1),
  }),
});

/**
 * The Past Masters wall, one Markdown file per Past Master in
 * src/content/past-masters/. A Past Master is named on the public site only
 * with their written permission, held by the Secretary: `consent: true` says
 * it has been given, and an entry without it fails the build.
 */
const pastMasters = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/past-masters' }),
  schema: ({ image }) =>
    z.object({
      name: z.string().min(3),
      /** Each year this Past Master was installed as Worshipful Master. */
      years: z.array(z.number().int().min(1909).max(2100)).min(1),
      consent: z.literal(true),
      /** Only with permission for the photo too. */
      photo: z.object({ src: image(), alt: z.string().min(10) }).optional(),
    }),
});

export const collections = { events, history, historySources, pastMasters };
