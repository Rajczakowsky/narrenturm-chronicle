import { z } from 'astro/zod';

/** Shared primitives for all content collections. */

export const tomeSchema = z.enum(['I', 'II', 'III']);

/** A person's alias. A spoiler alias is searchable but shown only behind a spoiler latch. */
export const personAliasSchema = z.union([
  z.string(),
  z
    .object({
      name: z.string(),
      /** The tome that reveals this name, or true for an unspecific spoiler. */
      spoiler: z.union([z.boolean(), tomeSchema]),
    })
    .strict(),
]);

export const presenceSchema = z.enum(['on-scene', 'mentioned']);

export const quoteSchema = z.object({
  text: z.string(),
  speaker: z.string().optional(),
  ref: z.string().optional(), // e.g. "N rozdz. 21" or "LP rozdz. 22"
});

export const spoilerSchema = z.object({
  label: z.string(),
  scope: z.enum(['I', 'II', 'III', 'history']),
  text: z.string(),
});

export const mediaSlotSchema = z.object({
  key: z.string(), // logical R2 key, e.g. "places/bardo/hero" — never a full URL
  alt: z.string(),
  caption: z.string().optional(),
});

export const historyEntrySchema = z.object({
  year: z.string(), // flexible: "1425", "ok. 1425", "3 grudnia 1425", "1415"
  text: z.string(),
  /** When set, the entry's own `text` is treated as gated behind this tome. */
  spoilerScope: tomeSchema.optional(),
});

export const sourceSchema = z.object({
  name: z.string(),
  url: z.string().url().optional(),
  note: z.string().optional(), // "wtórne", "za Liber", etc.
});

/**
 * A cross-collection link. YAML may use a bare slug (`reynevan`) or an explicit
 * `{ collection, id }` when the same slug could exist in more than one collection.
 * Resolved at render time; a missing entry stays plain text.
 */
export const entityRefSchema = z.union([
  z.string(),
  z.object({
    collection: z.enum(['books', 'characters', 'whos-who', 'places', 'battles', 'factions']),
    id: z.string(),
  }),
]);
