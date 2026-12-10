import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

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
      })
      .refine((e) => !e.end || e.end > e.start, { message: 'end must be after start' }),
});

export const collections = { events };
