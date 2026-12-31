import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import {
  tomeSchema,
  presenceSchema,
  quoteSchema,
  spoilerSchema,
  personAliasSchema,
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
        /** Set to 'group' for families, orders and other collective entries. */
        kind: z.enum(['person', 'group']).optional(),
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
    otherNames: z.array(personAliasSchema).optional(),
    role: z.string(),
    appearsIn: z.array(tomeSchema),
  }),
  /** Set to 'group' for families, orders and other collective entries. */
  kind: z.enum(['person', 'group']).optional(),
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
  /** Curated, ordered people for the "Ludzie wokół niego" strip. Omitted: automatic list. */
  around: z
    .array(
      z.object({
        /** Slug in characters or whos-who. */
        character: z.string().min(1),
        /** Visible without a spoiler latch: keep free of major spoilers. Falls back to the book cast oneLiner or Who's Who idline. */
        note: z.string().min(1).optional(),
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
  otherNames: z.array(personAliasSchema).optional(),
  /** Set to 'group' for families, orders and other collective entries. */
  kind: z.enum(['person', 'group']).optional(),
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
        /** Set to 'group' for families, orders and other collective entries. */
        kind: z.enum(['person', 'group']).optional(),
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
        /** A plain string is a person. Use { name, kind: 'group' } for garrisons, families and other collective entries. */
        commanders: z.array(
          z.union([
            z.string(),
            z.object({
              name: z.string(),
              kind: z.enum(['person', 'group']).optional(),
            }).strict(),
          ])
        ),
        strength: z.string(),
        goal: z.string(),
      })
    ),
    keyFigures: z.array(
      z.object({
        name: z.string(),
        side: z.string(),
        /** Set to 'group' for families, orders and other collective entries. */
        kind: z.enum(['person', 'group']).optional(),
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
        /** Set to 'group' for families, orders and other collective entries. */
        kind: z.enum(['person', 'group']).optional(),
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
/* Map stops (/mapa, book mode)                                        */
/* ------------------------------------------------------------------ */
/**
 * One file per unique map location (`<slug>.yaml`), not per route appearance.
 * Coordinates are plain WGS84 `lat`/`lon`, so the same data drives a
 * coordinate-projected SVG or a Leaflet/MapLibre island.
 */
const mapStopsSchema = z.object({
  name: z.string(),
  region: z.string().optional(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  /** Fictional or unlocated places: draw the pin as approximate. */
  approximate: z.boolean().default(false),
  type: z.enum(['place', 'battle', 'route-point']),
  /** Marker icon category. */
  kind: z.enum(['city', 'castle', 'monastery', 'inn', 'wild']).optional(),
  /** Slug in `places` when the stop has a /miejsca/[slug] page. */
  place: z.string().optional(),
  /** Slug in `battles` when the stop is the site of a /bitwy/[slug] page. */
  battle: z.string().optional(),
  /**
   * Every appearance of this location on a book route, in route order.
   * A location visited in several books has one entry per book.
   * Tom I keeps the prototype numbering: Sensenberg is order 0 ("Przed drogą",
   * `offRoute: true`) and the numbered route runs 1–18; Toms II and III run from 1.
   */
  bookRoutes: z
    .array(
      z.object({
        book: tomeSchema,
        order: z.number().int().nonnegative(),
        /** Chapter numbers within the book, e.g. "1–3" or "17–18, 19". */
        chapter: z.string(),
        dateLabel: z.string(),
        /** Fractional year (e.g. 1428.21) for placing the stop on the 1419–1436 timeline. */
        sortDate: z.number(),
        /** Main stop (large marker) vs minor stop. */
        main: z.boolean(),
        /** `mentioned`: the book names the place on this leg but does not show it. */
        presence: presenceSchema.default('on-scene'),
        /** Shown before the numbered route starts (Sensenberg). */
        offRoute: z.boolean().optional(),
        /** Spoiler-free note shown on the stop card. */
        note: z.string(),
        /**
         * Major spoiler only (battle outcome, death, ending). `text` holds the gated
         * part, so a major-spoilers-only mode hides just this; a whole-book gate can
         * still hide entire Tom II/III routes regardless of this field.
         */
        spoiler: spoilerSchema.optional(),
      })
    )
    .min(1),
});

/* ------------------------------------------------------------------ */
/* Timeline (/mapa, history mode, 1419–1436)                           */
/* ------------------------------------------------------------------ */
/** One file per historical event (`<slug>.yaml`). */
const timelineSchema = z.object({
  /** Chronological position, 1–25. */
  order: z.number().int().positive(),
  year: z.number().int(),
  dateLabel: z.string(),
  /** Fractional year (e.g. 1428.21), comparable with `bookRoutes[].sortDate`. */
  sortDate: z.number(),
  title: z.string(),
  /** Short line under the title, e.g. "Husyci przeciw krucjacie Zygmunta". */
  subtitle: z.string().optional(),
  summary: z.string(),
  /** Outcome that is safe to show (not a major spoiler). */
  outcome: z.string().optional(),
  /**
   * Major-spoiler outcome (battle result shown in the books). `text` holds the
   * gated outcome; `outcome` is then omitted.
   */
  spoiler: spoilerSchema.optional(),
  lat: z.number().min(-90).max(90).optional(),
  lon: z.number().min(-180).max(180).optional(),
  approximate: z.boolean().optional(),
  /** Happened far outside the map area (Golubac, the Battle of the Herrings): list only, no pin. */
  offMap: z.boolean().optional(),
  /** Regional campaign without a single site (Wielka Rejza); `lat`/`lon` is a representative point. */
  campaign: z.boolean().optional(),
  /** Map-stop slugs along a campaign route. */
  stops: z.array(z.string()).optional(),
  /** Slug in `places`. */
  place: z.string().optional(),
  /** Slug in `battles`. */
  battle: z.string().optional(),
  /** Slug in `factions`, for events without a battle or place page. */
  faction: z.string().optional(),
  /** How the books treat the event. */
  inBooks: z.enum(['present', 'nearby', 'off-screen']).optional(),
  /** Book references, e.g. "BB 18" or "N 29". */
  refs: z.string().optional(),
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
