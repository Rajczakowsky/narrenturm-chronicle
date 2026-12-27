/**
 * Coordinate projection and schematic base geography for /mapa.
 *
 * Convention (shared with the schematic maps on /miejsca): an equirectangular
 * projection with longitude scaled by cos(latitude) at the centre of the world
 * box, so 1 SVG unit is the same ground distance horizontally and vertically.
 *
 *   x = (lon - WORLD_BOUNDS.minLon) * KX * UNITS_PER_DEGREE
 *   y = (WORLD_BOUNDS.maxLat - lat) * UNITS_PER_DEGREE
 *
 * WORLD_BOUNDS is the documented geographic extent of the SVG coordinate space.
 * A future painted or engraved base map can be dropped in as one <image> whose
 * corners are the four corners of WORLD_BOUNDS projected with `project()`;
 * every pin, route and label then lines up without changing anything else.
 *
 * Per-book framing is done only with the SVG `viewBox` (BOOK_FRAMES), never by
 * re-projecting, so all three books share one coordinate space.
 */

export type Tome = 'I' | 'II' | 'III';
export const TOMES: Tome[] = ['I', 'II', 'III'];

export interface LatLon {
  lat: number;
  lon: number;
}

export interface Bounds {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Geographic extent of the whole SVG coordinate space (Upper Franconia to Małopolska, south Bohemia to Łęczyca). */
export const WORLD_BOUNDS: Bounds = {
  minLat: 49.0,
  maxLat: 52.35,
  minLon: 11.0,
  maxLon: 20.1,
};

/** SVG units per degree of latitude. */
export const UNITS_PER_DEGREE = 300;

const CENTRE_LAT = (WORLD_BOUNDS.minLat + WORLD_BOUNDS.maxLat) / 2;
/** Longitude compression at the centre latitude. */
export const KX = Math.cos((CENTRE_LAT * Math.PI) / 180);

/** Ground distance of one degree of latitude, km. */
const KM_PER_DEGREE = 111.2;

/** Ground distance represented by one SVG unit, km. */
export const KM_PER_UNIT = KM_PER_DEGREE / UNITS_PER_DEGREE;

export function project(lat: number, lon: number): Point {
  return {
    x: (lon - WORLD_BOUNDS.minLon) * KX * UNITS_PER_DEGREE,
    y: (WORLD_BOUNDS.maxLat - lat) * UNITS_PER_DEGREE,
  };
}

/** Size of the whole world box in SVG units. */
export const WORLD_SIZE = (() => {
  const br = project(WORLD_BOUNDS.minLat, WORLD_BOUNDS.maxLon);
  return { w: br.x, h: br.y };
})();

/**
 * Per-book frames, as geographic bounds.
 * - Tom I: Lower Silesia (Sensenberg, Świdnica, Jawor, Oleśnica, Wrocław, Strzelin, Ziębice, Bardo).
 * - Tom II: Silesia and Bohemia (Prague, Kolín, Trosky, Nysa, Frankenstein, Kłodzko).
 * - Tom III: Silesia, Bohemia, Saxony, Upper Franconia and the Polish stops (Kulmbach, Cheb,
 *   Bolesławiec, Lipany, Racibórz, Opava, Lelów, Łęczyca).
 */
export const BOOK_FRAME_BOUNDS: Record<Tome, Bounds> = {
  I: { minLon: 15.5, maxLon: 17.78, minLat: 50.27, maxLat: 51.4 },
  II: { minLon: 13.98, maxLon: 17.74, minLat: 49.9, maxLat: 51.36 },
  III: { minLon: 11.08, maxLon: 20.02, minLat: 49.2, maxLat: 52.27 },
};

export function boundsToViewBox(b: Bounds): ViewBox {
  const tl = project(b.maxLat, b.minLon);
  const br = project(b.minLat, b.maxLon);
  return { x: tl.x, y: tl.y, w: br.x - tl.x, h: br.y - tl.y };
}

export const BOOK_FRAMES: Record<Tome, ViewBox> = {
  I: boundsToViewBox(BOOK_FRAME_BOUNDS.I),
  II: boundsToViewBox(BOOK_FRAME_BOUNDS.II),
  III: boundsToViewBox(BOOK_FRAME_BOUNDS.III),
};

export function viewBoxAttr(v: ViewBox): string {
  const f = (n: number) => n.toFixed(1);
  return `${f(v.x)} ${f(v.y)} ${f(v.w)} ${f(v.h)}`;
}

/** True when a projected point lies inside a viewBox (with an optional margin in SVG units). */
export function inView(p: Point, v: ViewBox, margin = 0): boolean {
  return p.x >= v.x + margin && p.x <= v.x + v.w - margin && p.y >= v.y + margin && p.y <= v.y + v.h - margin;
}

/** SVG path through a list of [lat, lon] pairs. */
export function pathFromLatLon(points: [number, number][], close = false): string {
  const d = points
    .map(([lat, lon], i) => {
      const p = project(lat, lon);
      return `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(' ');
  return close ? d + ' Z' : d;
}

/* ------------------------------------------------------------------ */
/* Base geography (simplified real coordinates, [lat, lon])            */
/* ------------------------------------------------------------------ */

export interface River {
  id: string;
  name: string;
  points: [number, number][];
  /** Where the italic river label sits, and its rotation in degrees. */
  label: { lat: number; lon: number; rotate: number };
}

export const RIVERS: River[] = [
  {
    id: 'odra',
    name: 'Odra',
    points: [
      [49.94, 18.33], [50.09, 18.22], [50.2, 18.2], [50.34, 18.13], [50.45, 17.97], [50.57, 17.86],
      [50.67, 17.93], [50.8, 17.72], [50.86, 17.47], [50.95, 17.38], [51.04, 17.22], [51.11, 17.04],
      [51.22, 16.8], [51.33, 16.55], [51.42, 16.25], [51.53, 16.07], [51.67, 15.8], [51.8, 15.72],
      [52.0, 15.5], [52.06, 15.42], [52.2, 15.0], [52.35, 14.75],
    ],
    label: { lat: 51.3, lon: 16.78, rotate: -40 },
  },
  {
    id: 'nysa-klodzka',
    name: 'Nysa Kłodzka',
    points: [
      [50.1, 16.78], [50.25, 16.68], [50.36, 16.64], [50.44, 16.65], [50.47, 16.7], [50.51, 16.75],
      [50.53, 16.8], [50.55, 16.88], [50.49, 17.0], [50.45, 17.15], [50.44, 17.3], [50.48, 17.36],
      [50.58, 17.38], [50.68, 17.45], [50.76, 17.56], [50.83, 17.63],
    ],
    label: { lat: 50.62, lon: 17.47, rotate: -62 },
  },
  {
    id: 'bobr',
    name: 'Bóbr',
    points: [
      [50.66, 15.9], [50.78, 15.82], [50.85, 15.72], [50.9, 15.73], [51.0, 15.62], [51.1, 15.5],
      [51.2, 15.55], [51.26, 15.57], [51.4, 15.45], [51.55, 15.3], [51.7, 15.2], [51.85, 15.22],
      [52.05, 15.1],
    ],
    label: { lat: 51.42, lon: 15.5, rotate: -70 },
  },
  {
    id: 'laba',
    name: 'Łaba',
    points: [
      [50.2, 15.83], [50.08, 15.78], [50.04, 15.6], [50.04, 15.35], [50.03, 15.2], [50.1, 15.05],
      [50.15, 14.9], [50.19, 14.7], [50.31, 14.5], [50.36, 14.47], [50.44, 14.37], [50.5, 14.2],
      [50.56, 14.13], [50.66, 14.04], [50.78, 14.2], [50.87, 14.23], [50.98, 13.93], [51.05, 13.74],
      [51.16, 13.47], [51.3, 13.3], [51.45, 13.2], [51.6, 13.0], [51.8, 12.8],
    ],
    label: { lat: 50.5, lon: 14.12, rotate: -60 },
  },
  {
    id: 'weltawa',
    name: 'Wełtawa',
    points: [
      [49.2, 14.42], [49.3, 14.3], [49.41, 14.26], [49.6, 14.2], [49.75, 14.17], [49.85, 14.35],
      [49.95, 14.4], [50.03, 14.4], [50.09, 14.41], [50.18, 14.38], [50.25, 14.4], [50.36, 14.47],
    ],
    label: { lat: 49.66, lon: 14.1, rotate: -80 },
  },
];

export interface Ridge {
  id: string;
  name?: string;
  points: [number, number][];
  label?: { lat: number; lon: number; rotate: number };
}

/** Mountain ridges drawn as small hachure strokes along the line. */
export const RIDGES: Ridge[] = [
  {
    id: 'karkonosze',
    name: 'Karkonosze',
    points: [[50.83, 15.3], [50.78, 15.45], [50.74, 15.6], [50.73, 15.74], [50.77, 15.9]],
    label: { lat: 50.67, lon: 15.62, rotate: 0 },
  },
  {
    id: 'gory-izerskie',
    points: [[50.86, 15.1], [50.9, 15.25], [50.93, 15.4]],
  },
  {
    id: 'gory-sowie',
    name: 'Góry Sowie',
    points: [[50.72, 16.35], [50.68, 16.48], [50.63, 16.58], [50.58, 16.66]],
    label: { lat: 50.72, lon: 16.42, rotate: -30 },
  },
  {
    id: 'sudety-wschodnie',
    name: 'Sudety',
    points: [[50.4, 16.3], [50.3, 16.55], [50.22, 16.8], [50.15, 17.05], [50.08, 17.25]],
    label: { lat: 50.17, lon: 16.62, rotate: 25 },
  },
  {
    id: 'jeseniky',
    points: [[50.2, 17.0], [50.1, 17.15], [50.0, 17.23], [49.9, 17.3]],
  },
  {
    id: 'rudawy',
    points: [[50.3, 12.4], [50.45, 12.7], [50.6, 13.0], [50.72, 13.35], [50.8, 13.7]],
  },
];

export interface Border {
  id: string;
  points: [number, number][];
}

/** Subtle historical border lines (approximate, c. 1425). */
export const BORDERS: Border[] = [
  {
    // Bohemian crown lands: Bohemia, Lusatia and Silesia against Saxony, Brandenburg and Poland.
    id: 'korona-czeska',
    points: [
      [49.0, 12.6], [49.3, 12.55], [49.55, 12.45], [49.8, 12.35], [50.05, 12.25], [50.25, 12.2],
      [50.4, 12.45], [50.55, 12.7], [50.7, 13.0], [50.85, 13.4], [50.95, 13.8], [51.0, 14.2],
      [51.05, 14.6], [51.1, 14.95], [51.25, 15.0], [51.45, 15.05], [51.65, 15.0], [51.85, 15.05],
      [52.0, 15.3], [52.05, 15.6], [51.95, 15.9], [51.75, 16.1], [51.6, 16.4], [51.5, 16.7],
      [51.45, 17.0], [51.4, 17.4], [51.35, 17.8], [51.25, 18.1], [51.05, 18.35], [50.8, 18.5],
      [50.55, 18.55], [50.3, 18.5], [50.05, 18.45], [49.85, 18.4], [49.6, 18.55], [49.4, 18.5],
    ],
  },
  {
    // Silesia against Bohemia and Moravia, along the Sudetes.
    id: 'slask-czechy',
    points: [
      [51.1, 14.95], [50.95, 15.1], [50.85, 15.3], [50.78, 15.55], [50.72, 15.8], [50.66, 16.0],
      [50.55, 16.15], [50.45, 16.3], [50.3, 16.45], [50.2, 16.65], [50.15, 16.9], [50.1, 17.15],
      [50.0, 17.35], [49.9, 17.6], [49.8, 17.9], [49.7, 18.1],
    ],
  },
  {
    // Poland against Silesia and Moravia in the east.
    id: 'polska',
    points: [
      [51.25, 18.1], [51.1, 18.45], [50.9, 18.75], [50.7, 19.0], [50.45, 19.1], [50.2, 19.2], [49.9, 19.0],
    ],
  },
];

export interface RegionLabel {
  name: string;
  lat: number;
  lon: number;
}

export const REGION_LABELS: RegionLabel[] = [
  { name: 'Śląsk', lat: 51.2, lon: 16.55 },
  { name: 'Czechy', lat: 49.92, lon: 14.75 },
  { name: 'Łużyce', lat: 51.32, lon: 14.55 },
  { name: 'Saksonia', lat: 51.2, lon: 13.0 },
  { name: 'Frankonia', lat: 49.78, lon: 11.35 },
  { name: 'Morawy', lat: 49.55, lon: 17.05 },
  { name: 'Polska', lat: 51.62, lon: 18.75 },
];

/** Faint context towns that are not route stops. */
export const CONTEXT_TOWNS: RegionLabel[] = [
  { name: 'Legnica', lat: 51.207, lon: 16.16 },
  { name: 'Brzeg', lat: 50.86, lon: 17.47 },
  { name: 'Opole', lat: 50.67, lon: 17.93 },
  { name: 'Jelenia Góra', lat: 50.9, lon: 15.73 },
  { name: 'Drezno', lat: 51.05, lon: 13.74 },
  { name: 'Głogów', lat: 51.66, lon: 16.08 },
];

export interface Hachure {
  x: number;
  y: number;
  rotate: number;
  scale: number;
}

/** Small ridge strokes spaced along each mountain line. */
export function ridgeHachures(step = 9): Hachure[] {
  const out: Hachure[] = [];
  for (const ridge of RIDGES) {
    const pts = ridge.points.map(([lat, lon]) => project(lat, lon));
    let carry = 0;
    let k = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      let d = carry;
      while (d < len) {
        const t = d / len;
        out.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          rotate: angle,
          scale: 0.8 + ((k * 7) % 5) * 0.1,
        });
        d += step;
        k++;
      }
      carry = d - len;
    }
  }
  return out;
}

/** Pick a round scale-bar length (km) that is roughly a fifth of the frame width. */
export function scaleBarKm(view: ViewBox): number {
  const widthKm = view.w * KM_PER_UNIT;
  const target = widthKm / 5;
  const steps = [5, 10, 20, 25, 50, 100, 200];
  let best = steps[0]!;
  for (const s of steps) if (Math.abs(s - target) < Math.abs(best - target)) best = s;
  return best;
}

export function kmToUnits(km: number): number {
  return km / KM_PER_UNIT;
}
