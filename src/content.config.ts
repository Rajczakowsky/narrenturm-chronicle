import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import {
  tomeSchema,
  presenceSchema,
  quoteSchema,
  spoilerSchema,
  mediaSlotSchema,
  historyEntrySchema,
  sourceSchema,
  entityRefSchema,
} from './content/_shared';

/* ------------------------------------------------------------------ */
/* Books                                                               */
/* ------------------------------------------------------------------ */
const bookSchema = z.object({
  title: z.string(),
  englishTitle: z.string().optional(),
  tagline: z.string(),
  firstPublished: z.number(),
  actionSpan: z.string(), // "Od lata do grudnia 1425"
  setting: z.string(),
  summary: z.object({
    polishEdition: z.string(),
    englishEdition: z.string().optional(),
    placeAndTime: z.string(),
    length: z.string().optional(),
  }),
  about: z.object({
    heading: z.string(),
    body: z.string(),
    inRealHistory: z.string(),
  }),
  beforeYouStart: z.array(
    z.object({
      title: z.string(),
      body: z.string(),
      sources: z.array(z.string()).optional(),
    })
  ),
  plotActs: z.array(
    z.object({
      number: z.number(),
      title: z.string(),
      route: z.string(),
      chapters: z.string(),
      summary: z.string(),
      historyNote: z.string().optional(),
      spoiler: spoilerSchema.optional(),
    })
  ),
  inThisBook: z.object({
    characters: z.array(
      z.object({
        character: z.string(),
        name: z.string().optional(),
        oneLiner: z.string(),
        historical: z.enum(['fictional', 'historical', 'uncertain']),
        alsoIn: z.array(tomeSchema).optional(),
      })
    ),
    places: z.array(
      z.object({
        place: z.string(),
        name: z.string().optional(),
        role: z.string(),
        chapters: z.string().optional(),
      })
    ),
    battles: z.array(
      z.object({
        battle: z.string(),
        name: z.string().optional(),
        note: z.string(),
        presence: z.string().optional(), // "Reynevan tam jest"
      })
    ),
    factions: z.array(
      z.object({
        faction: z.string(),
        name: z.string().optional(),
        short: z.string(),
      })
    ),
  }),
  historyInThisBook: z.array(
    z.object({
      topic: z.string(),
      inBook: z.string(),
      inHistory: z.string(),
      interpretation: z.string(),
    })
  ),
  whatKindOfBook: z.object({
    tone: z.string(),
    humor: z.string(),
    themes: z.string(),
    warnings: z.string(),
  }),
  nextVolume: z
    .object({
      book: z.string(),
      note: z.string(),
    })
    .optional(),
  heroMedia: mediaSlotSchema.optional(),
  quote: quoteSchema.optional(),
});

/* ------------------------------------------------------------------ */
/* Characters (full pages)                                             */
/* ------------------------------------------------------------------ */
const characterSchema = z.object({
  banner: z.object({
    overline: z.string(),
    name: z.string(),
    otherNames: z.array(z.string()).optional(),
    role: z.string(),
    appearsIn: z.array(tomeSchema),
  }),
  whoIs: z.string(), // narrative panel
  /** Stacked profile title. Wrap a phrase in *asterisks* for the gold italic. */
  profileEpithet: z.array(z.string()).max(3).optional(),
  inShort: z.object({
    fullName: z.string(),
    origin: z.string(),
    traits: z.array(z.string()),
    occupation: z.string(),
    firstAppearance: z.string(),
  }),
  quote: quoteSchema,
  road: z.array(
    z.object({
      tome: tomeSchema,
      panel: z.string(),
      /** Optional so Tom II/III panels can put the entire gated paragraph inside `spoiler.text`. */
      summary: z.string().optional(),
      spoiler: spoilerSchema.optional(),
      /** Caption under the derived scene image. The image key stays derived; do not store a path here. */
      scene: z
        .object({
          chapter: z.number().int().positive().optional(),
          caption: z.string().optional(),
          alt: z.string().optional(),
        })
        .optional(),
    })
  ),
  /** Optional panels present on some of the 14 character pages. */
  history: z.string().optional(),
  booksVsHistory: z.string().optional(),
  relations: z
    .array(
      z.object({
        with: z.string(),
        type: z.enum(['enemy', 'ally', 'complex']),
        note: z.string(),
        faction: z.string().optional(),
      })
    )
    .optional(),
  whatSapkowskiDoes: z.string(),
  heroMedia: mediaSlotSchema.optional(),
  /** Optional circle for grouping on /postacie (same values as Who's Who `circle`). */
  circle: z
    .enum(['companions', 'hussites', 'church', 'dukes', 'thugs-robbers', 'black-riders', 'magic'])
    .optional(),
  // Backlinks: places, battles, factions that reference this character replace manual lists
});

/* ------------------------------------------------------------------ */
/* Who's Who (minor character cards)                                   */
/* ------------------------------------------------------------------ */
export const whosWhoCircleSchema = z.enum([
  'companions',
  'hussites',
  'church',
  'dukes',
  'thugs-robbers',
  'black-riders',
  'magic',
]);

const whosWhoSchema = z.object({
  name: z.string(),
  /** Which circle the card is grouped under on the single /kto-jest-kim page. */
  circle: whosWhoCircleSchema,
  /** Aliases and other spellings; also matched by the page search. */
  otherNames: z.array(z.string()).optional(),
  /** Optional portrait key override. Defaults to `characters/<slug>/portrait`. */
  portrait: z.string().optional(),
  /** Real historical person. Falls back to `Boolean(history)` when omitted. */
  historical: z.boolean().optional(),
  idline: z.string(), // "Hejtman polowy Sierotek · Postać historyczna · Tomy II–III"
  summary: z.string(),
  tomes: z.array(tomeSchema),
  /** Per-tome narrative blocks so Tom II/III can be gated separately. */
  books: z.array(
    z.object({
      tome: tomeSchema,
      text: z.string(),
      spoiler: spoilerSchema.optional(),
    })
  ),
  history: z.string().optional(), // fictional characters may not have one
  note: z.string().optional(),
  refs: z.array(z.string()).optional(), // "N 22, 27 · BB 7–9, 16 · LP 22"
  related: z.array(entityRefSchema).optional(),
});

/* ------------------------------------------------------------------ */
/* Places                                                              */
/* ------------------------------------------------------------------ */
const placeSchema = z.object({
  banner: z.object({
    overline: z.string(),
    name: z.string(),
    otherNames: z.array(z.string()).optional(),
    role: z.string(),
    appearsIn: z.array(
      z.object({
        tome: tomeSchema,
        presence: presenceSchema,
      })
    ),
    label: z.string(), // "Miejsce rzeczywiste"
    media: mediaSlotSchema.optional(),
  }),
  summary: z.object({
    type: z.string(),
    region: z.string(),
    ruler: z.string().optional(),
    tomes: z.string(),
    firstAppearance: z.string(),
    coordinates: z
      .object({ lat: z.number(), lon: z.number() })
      .optional(),
    atlas: z.string(),
  }),
  whereLies: z.object({
    heading: z.string(),
    profile: z.string(),
  }),
  quote: quoteSchema,
  road: z.array(
    z.object({
      tome: tomeSchema,
      panel: z.string(),
      /** Optional so later tomes can put the entire gated paragraph inside `spoiler.text`. */
      summary: z.string().optional(),
      spoiler: spoilerSchema.optional(),
      /** Caption under the derived scene image. The image key stays derived; do not store a path here. */
      scene: z
        .object({
          chapter: z.number().int().positive().optional(),
          caption: z.string().optional(),
          alt: z.string().optional(),
        })
        .optional(),
    })
  ),
  whoYoullMeet: z
    .array(
      z.object({
        /** Always present so unindexed names still render as plain text. */
        name: z.string(),
        /** Optional slug in `characters` or `whos-who`. Missing files render as `name`. */
        character: entityRefSchema.optional(),
        role: z.string(),
        tomes: z.array(tomeSchema),
        ref: z.string().optional(),
      })
    )
    .optional(),
  events: z.array(
    z.object({
      date: z.string(),
      text: z.string(),
      ref: z.string().optional(),
      spoiler: spoilerSchema.optional(),
    })
  ),
  history: z.object({
    circa: z.string(),
    anachronisms: z.array(z.string()),
    timeline: z.array(historyEntrySchema),
    today: z.string(),
    sources: z.array(sourceSchema),
  }),
  booksVsHistory: z.string(),
  whatSapkowskiDoes: z.string(),
});

/* ------------------------------------------------------------------ */
/* Battles                                                             */
/* ------------------------------------------------------------------ */
const battleSchema = z.object({
  banner: z.object({
    date: z.string(),
    overline: z.string(),
    name: z.string(),
    otherNames: z.array(z.string()).optional(),
    role: z.string(),
    place: z.string().optional(),
    appearsIn: z.array(
      z.object({
        tome: tomeSchema,
        presence: presenceSchema,
      })
    ),
    label: z.string(),
  }),
  summary: z.object({
    date: z.string(),
    place: z.string(),
    tome: z.string(),
    result: z.string(),
    heroPresence: z.string().optional(),
    spoiler: spoilerSchema.optional(),
  }),
  whoFought: z.object({
    heading: z.string(),
    sides: z.array(
      z.object({
        name: z.string(),
        commanders: z.array(z.string()),
        strength: z.string(),
        goal: z.string(),
      })
    ),
    keyFigures: z.array(
      z.object({
        name: z.string(),
        side: z.string(),
        role: z.string(),
        historical: z.boolean(),
        ref: z.string().optional(),
      })
    ),
  }),
  phases: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      diagramNote: z.string().optional(),
    })
  ),
  result: z.string(),
  inBooks: z.string(), // narrative of hero involvement
  quote: quoteSchema,
  whatItChanges: z.string(),
  aftermath: z.array(
    z.object({
      when: z.string(),
      text: z.string(),
      ref: z.string().optional(),
    })
  ),
  history: z.object({
    dateAndPlace: z.string(),
    timeline: z.array(historyEntrySchema),
    sources: z.array(sourceSchema),
  }),
  booksVsHistory: z.array(
    z.object({
      aspect: z.string(),
      inBooks: z.string(),
      inHistory: z.string(),
      verdict: z.string(),
    })
  ),
  nextBattle: z.string().optional(),
  heroMedia: mediaSlotSchema.optional(),
});

/* ------------------------------------------------------------------ */
/* Factions                                                            */
/* ------------------------------------------------------------------ */
const aimSchema = z.object({
  title: z.string().optional(),
  text: z.string(),
  ref: z.string().optional(),
});

const factionSchema = z.object({
  banner: z.object({
    overline: z.string(),
    name: z.string(),
    otherNames: z.array(z.string()).optional(),
    role: z.string(),
    shortLine: z.string(),
    emblem: z.string().optional(),
    appearsIn: z.array(
      z.object({
        tome: tomeSchema,
        presence: presenceSchema,
      })
    ),
  }),
  inShort: z.object({
    leaders: z.string(),
    bases: z.string(),
    emblem: z.string(),
    goal: z.string(),
    allies: z.string(),
    enemies: z.string(),
    firstAppearance: z.string(),
  }),
  whoTheyAre: z.object({
    heading: z.string(),
    body: z.string(),
  }),
  quote: quoteSchema.optional(),
  road: z.array(
    z.object({
      tome: tomeSchema,
      panel: z.string(),
      /** Optional so Tom II/III panels can put the entire gated paragraph inside `spoiler.text`. */
      summary: z.string().optional(),
      spoiler: spoilerSchema.optional(),
      /** Caption under the derived scene image. The image key stays derived; do not store a path here. */
      scene: z
        .object({
          chapter: z.number().int().positive().optional(),
          caption: z.string().optional(),
          alt: z.string().optional(),
        })
        .optional(),
    })
  ),
  branches: z
    .array(
      z.object({
        name: z.string(),
        description: z.string(),
        roleInPlot: z.string(),
      })
    )
    .optional(),
  schism: z.string().optional(),
  goalsAndMethods: z.object({
    /** Display title. A line break starts a new line; `*words*` are the gold italic. */
    heading: z.string().optional(),
    goals: z.array(z.union([z.string(), aimSchema])),
    methods: z.array(z.union([z.string(), aimSchema])),
    arms: z.string().optional(),
  }),
  whoYoullMeet: z
    .array(
      z.object({
        /** Always present so unindexed names still render as plain text. */
        name: z.string(),
        /** Optional slug in `characters` or `whos-who`. Missing files render as `name`. */
        person: entityRefSchema.optional(),
        /** Logical portrait key when the painting is not filed under the person slug. */
        portrait: z.string().optional(),
        role: z.string(),
        tomes: z.array(tomeSchema),
      })
    )
    .optional(),
  relations: z
    .array(
      z.object({
        with: z.string(),
        type: z.enum(['enemy', 'ally', 'complex']),
        note: z.string(),
        /** Optional faction slug. A missing file renders `with` as plain text. */
        faction: z.string().optional(),
      })
    )
    .optional(),
  history: z.object({
    circa: z.string(),
    timeline: z.array(historyEntrySchema),
    sources: z.array(sourceSchema),
  }),
  booksVsHistory: z.string(),
  mythVsBook: z.string().optional(), // "MIT A KSIĄŻKA" panel present in some factions
  whatSapkowskiDoes: z.string(),
  heroMedia: mediaSlotSchema.optional(),
});

/* ------------------------------------------------------------------ */
/* Future collections (lightweight, for reference alignment)           */
/* ------------------------------------------------------------------ */
const mapStopsSchema = z.object({
  lat: z.number(),
  lon: z.number(),
  approximate: z.boolean().default(false),
  type: z.enum(['place', 'battle', 'route-point']),
  bookRoutes: z
    .array(
      z.object({
        book: z.string(),
        order: z.number(),
      })
    )
    .optional(),
  place: z.string().optional(),
  battle: z.string().optional(),
  blurb: z.string(),
});

const timelineSchema = z.object({
  // Dual story/history tracks for 1419–1434
  events: z.array(
    z.object({
      date: z.string(),
      story: z.string().optional(),
      history: z.string().optional(),
      relatedPlaces: z.array(z.string()).optional(),
      relatedBattles: z.array(z.string()).optional(),
      spoiler: spoilerSchema.optional(),
    })
  ),
});

/* ------------------------------------------------------------------ */
/* Collections (PL only for launch; EN will mirror under en/)          */
/* ------------------------------------------------------------------ */
const books = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/pl/books' }),
  schema: bookSchema,
});

const characters = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/pl/characters' }),
  schema: characterSchema,
});

const whosWho = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/pl/whos-who' }),
  schema: whosWhoSchema,
});

const places = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/pl/places' }),
  schema: placeSchema,
});

const battles = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/pl/battles' }),
  schema: battleSchema,
});

const factions = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/pl/factions' }),
  schema: factionSchema,
});

const mapStops = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/pl/map-stops' }),
  schema: mapStopsSchema,
});

const timeline = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/pl/timeline' }),
  schema: timelineSchema,
});


/* ------------------------------------------------------------------ */
/* Standalone pages (e.g. /autor)                                      */
/* ------------------------------------------------------------------ */
/** Text may contain inline links written as [label](/route). */
const richText = z.string();

const authorPageSchema = z.object({
  title: z.string(),
  description: z.string(),
  hero: z.object({
    kicker: z.string(),
    name: z.string(),
    subtitle: z.string(),
    lead: z.string(),
    banner: mediaSlotSchema,
    portrait: mediaSlotSchema,
    facts: z.array(z.object({ label: z.string(), value: z.string() })),
    cta: z.string(),
    scroll: z.string(),
  }),
  sections: z.array(
    z.object({
      id: z.string(),
      nav: z.string(),
      label: z.string(),
      title: z.string(),
      intro: z.string().optional(),
      body: richText.optional(),
      columns: z
        .object({ year: z.string(), award: z.string(), work: z.string(), result: z.string() })
        .optional(),
      groups: z
        .array(
          z.object({
            title: z.string(),
            rows: z.array(
              z.object({
                year: z.string(),
                award: z.string(),
                work: z.string(),
                result: z.string(),
              })
            ),
          })
        )
        .optional(),
      spoilers: z
        .array(z.object({ scope: tomeSchema, text: richText }))
        .optional(),
      quotes: z
        .array(
          z.object({
            text: z.string(),
            speaker: z.string().optional(),
            cite: z.string().optional(),
          })
        )
        .optional(),
      closing: richText.optional(),
    })
  ),
  sourcesSection: z.object({
    id: z.string(),
    nav: z.string(),
    label: z.string(),
    title: z.string(),
    items: z.array(sourceSchema),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/pl/pages' }),
  schema: authorPageSchema,
});

export const collections = {
  books,
  characters,
  'whos-who': whosWho,
  places,
  battles,
  factions,
  'map-stops': mapStops,
  timeline,
  pages,
};
