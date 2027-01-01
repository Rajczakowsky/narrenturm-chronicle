/**
 * Zoomed crops of the /mapa schematic map for place pages.
 *
 * Uses the same map-stop data, projection and coordinate space as /mapa, and is
 * drawn by the shared MapCanvas component, so a restyle of /mapa carries over.
 * Only the framing (viewBox), the choice of stops and their labels differ.
 */
import { getCollection } from 'astro:content';
import type { MapCanvasView, MapLabelPos, MapStop } from '../components/astro/MapCanvas.astro';
import {
  CONTEXT_TOWNS,
  KM_PER_UNIT,
  REGION_LABELS,
  RIDGES,
  RIVERS,
  inView,
  kmToUnits,
  project,
  scaleBarKm,
  type Tome,
  type ViewBox,
} from './map-projection';

type Anchor = MapLabelPos['anchor'];
interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
const hits = (a: Box, b: Box) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
const overlapArea = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));

const CHAR_W = 0.5;

function labelBox(x: number, y: number, l: MapLabelPos, width: number, size: number): Box {
  const lx = x + l.dx;
  const ly = y + l.dy;
  const x1 = l.anchor === 'start' ? lx : l.anchor === 'end' ? lx - width : lx - width / 2;
  return { x1: x1 - 2, y1: ly - size * 0.78, x2: x1 + width + 2, y2: ly + size * 0.24 };
}

function candidateSlots(gap: number, size: number): MapLabelPos[] {
  const slots: MapLabelPos[] = [];
  const rings = [gap, gap + size * 0.9, gap + size * 1.9, gap + size * 3];
  rings.forEach((g) => {
    slots.push(
      { anchor: 'start', dx: g, dy: size * 0.34 },
      { anchor: 'end', dx: -g, dy: size * 0.34 },
      { anchor: 'middle', dx: 0, dy: -g - size * 0.15 },
      { anchor: 'middle', dx: 0, dy: g + size * 0.95 },
      { anchor: 'start', dx: g * 0.75, dy: -g * 0.6 },
      { anchor: 'end', dx: -g * 0.75, dy: -g * 0.6 },
      { anchor: 'start', dx: g * 0.75, dy: g * 0.8 + size * 0.7 },
      { anchor: 'end', dx: -g * 0.75, dy: g * 0.8 + size * 0.7 },
    );
  });
  return slots;
}

/** Place maps are drawn in a 16:9 frame, like the image slot they replace. */
const ASPECT = 16 / 9;
/** Narrowest crop, SVG units (about 60 km across). */
const MIN_WIDTH = 170;
/** Widest crop, SVG units (about 210 km across). */
const MAX_WIDTH = 560;
/** Label sizes in units of u (1% of the crop width); larger than /mapa so they stay legible in a small panel. */
const LABEL_SIZE = 3.0;
const HERE_LABEL_SIZE = 3.6;

interface StopPoint {
  slug: string;
  place?: string;
  name: string;
  x: number;
  y: number;
  approximate: boolean;
  main: boolean;
  offRoute: boolean;
  mentioned: boolean;
  books: Tome[];
}

export interface PlaceMap {
  view: MapCanvasView;
  /** Link to /mapa with this stop selected, when the place is a map stop. */
  mapaHref: string;
  name: string;
  /** Slugs of the stops drawn, for checks. */
  stopSlugs: string[];
}

interface MapData {
  stops: StopPoint[];
  byPlace: Map<string, StopPoint>;
}

let cache: Promise<MapData> | undefined;

async function loadMapData(): Promise<MapData> {
  const raw = await getCollection('map-stops');
  const places = new Set((await getCollection('places')).map((p) => p.id));
  const stops: StopPoint[] = [];
  const byPlace = new Map<string, StopPoint>();
  for (const entry of raw) {
    const d = entry.data;
    const p = project(d.lat, d.lon);
    const books = d.bookRoutes.map((r) => r.book as Tome);
    const stop: StopPoint = {
      slug: entry.id,
      place: d.place && places.has(d.place) ? d.place : undefined,
      name: d.name,
      x: p.x,
      y: p.y,
      approximate: d.approximate,
      main: d.bookRoutes.some((r) => r.main),
      offRoute: d.bookRoutes.every((r) => r.offRoute ?? false),
      mentioned: d.bookRoutes.every((r) => r.presence === 'mentioned'),
      books,
    };
    stops.push(stop);
    if (stop.place) byPlace.set(stop.place, stop);
  }
  return { stops, byPlace };
}

function mapData() {
  cache ??= loadMapData();
  return cache;
}

/** Smallest crop width (SVG units) in which a point at offset (dx, dy) from the centre is inside with some room. */
function widthNeeded(dx: number, dy: number): number {
  return 2.6 * Math.max(Math.abs(dx), Math.abs(dy) * ASPECT);
}

export interface PlaceMapInput {
  slug: string;
  name: string;
  coordinates?: { lat: number; lon: number };
}

type Item = {
  id: string;
  stop: StopPoint | null;
  x: number;
  y: number;
  r: number;
  text: string;
  size: number;
  bold: boolean;
  priority: number;
  dist: number;
  here: boolean;
  marker?: number;
  member?: boolean;
  href?: string;
};

function layoutLocalMap(data: MapData, view: ViewBox, items: Item[], labelBudget: number): MapCanvasView {
  const u = view.w / 100;

  const fixed: Box[] = [];
  const addCentred = (lat: number, lon: number, text: string, size: number, charW: number, spacing = 0) => {
    const p = project(lat, lon);
    const width = text.length * size * charW + Math.max(0, text.length - 1) * spacing;
    fixed.push({ x1: p.x - width / 2 - 0.2 * u, y1: p.y - size * 0.85, x2: p.x + width / 2 + 0.2 * u, y2: p.y + size * 0.3 });
  };
  for (const rl of REGION_LABELS) addCentred(rl.lat, rl.lon, rl.name.toLocaleUpperCase('pl'), u * 2.5, 0.62, u * 2.5 * 0.32);
  for (const rv of RIVERS) addCentred(rv.label.lat, rv.label.lon, rv.name, u * 1.45, 0.5);
  for (const rg of RIDGES) if (rg.label && rg.name) addCentred(rg.label.lat, rg.label.lon, rg.name, u * 1.35, 0.5);
  for (const t of CONTEXT_TOWNS) {
    const p = project(t.lat, t.lon);
    if (data.stops.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 2 * u)) continue;
    const width = t.name.length * u * 1.3 * 0.5;
    fixed.push({ x1: p.x + 0.6 * u, y1: p.y - u * 1.1, x2: p.x + 1.0 * u + width, y2: p.y + u * 0.6 });
  }
  // Scale bar, bottom left.
  const scaleUnits = kmToUnits(scaleBarKm(view));
  fixed.push({ x1: view.x, y1: view.y + view.h - 6 * u, x2: view.x + 4 * u + scaleUnits + 6 * u, y2: view.y + view.h });

  const pinBoxes = items.map((it) => ({
    id: it.id,
    box: { x1: it.x - it.r - 0.2 * u, y1: it.y - it.r - 0.2 * u, x2: it.x + it.r + 0.2 * u, y2: it.y + it.r + 0.2 * u },
  }));
  const margin = 0.8 * u;

  type Cand = { slot: MapLabelPos; box: Box };
  const cands = new Map<string, Cand[]>();
  for (const it of items) {
    const width = it.text.length * it.size * CHAR_W * (it.bold ? 1.12 : 1.04) + 0.3 * u;
    const list: Cand[] = [];
    candidateSlots(it.r + 0.5 * u, it.size).forEach((slot) => {
      const box = labelBox(it.x, it.y, slot, width, it.size);
      const inside =
        box.x1 >= view.x + margin && box.x2 <= view.x + view.w - margin && box.y1 >= view.y + margin && box.y2 <= view.y + view.h - margin;
      if (inside) list.push({ slot, box });
    });
    if (list.length === 0) {
      const slot: MapLabelPos = { anchor: 'start', dx: it.r + 0.5 * u, dy: it.size * 0.34 };
      list.push({ slot, box: labelBox(it.x, it.y, slot, width, it.size) });
    }
    cands.set(it.id, list);
  }

  const labelled = new Set<string>();
  const choice = new Map<string, number>();
  const costOf = (it: Item, ci: number) => {
    const c = cands.get(it.id)![ci]!;
    let cost = ci * 0.25;
    for (const pin of pinBoxes) {
      if (pin.id === it.id) continue;
      if (hits(c.box, pin.box)) cost += 40 + overlapArea(c.box, pin.box) * 3;
    }
    for (const f of fixed) if (hits(c.box, f)) cost += 12 + overlapArea(c.box, f) * 1.5;
    for (const other of items) {
      if (other.id === it.id || !labelled.has(other.id)) continue;
      const oc = choice.get(other.id);
      if (oc === undefined) continue;
      const ob = cands.get(other.id)![oc]!.box;
      if (hits(c.box, ob)) cost += 80 + overlapArea(c.box, ob) * 4;
    }
    return cost;
  };

  const orderItems = [...items].sort((a, b) => a.priority - b.priority);
  for (const it of orderItems) {
    if (!it.here && !it.member && labelled.size >= labelBudget) break;
    const list = cands.get(it.id)!;
    let best = 0;
    let bestCost = Infinity;
    list.forEach((_, ci) => {
      const c = costOf(it, ci);
      if (c < bestCost) {
        bestCost = c;
        best = ci;
      }
    });
    // Drop a neighbour label that would still sit on another label or marker.
    if (!it.here && !it.member && bestCost >= 40) continue;
    choice.set(it.id, best);
    labelled.add(it.id);
  }
  // Relaxation: revisit placed labels with the others fixed.
  for (let iter = 0; iter < 6; iter++) {
    let changed = false;
    for (const it of orderItems) {
      if (!labelled.has(it.id)) continue;
      const list = cands.get(it.id)!;
      let best = choice.get(it.id)!;
      let bestCost = costOf(it, best);
      list.forEach((_, ci) => {
        const c = costOf(it, ci);
        if (c < bestCost - 1e-9) {
          bestCost = c;
          best = ci;
        }
      });
      if (best !== choice.get(it.id)) {
        choice.set(it.id, best);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const labelFor = (it: Item): MapLabelPos => {
    const slot = cands.get(it.id)![choice.get(it.id) ?? 0]!.slot;
    const far = Math.hypot(slot.dx, slot.dy) > it.r + it.size * 1.7;
    let leader: MapLabelPos['leader'];
    if (far) {
      const lx = it.x + slot.dx;
      const ly = it.y + slot.dy;
      const tx = slot.anchor === 'start' ? lx - 0.2 * u : slot.anchor === 'end' ? lx + 0.2 * u : lx;
      const ty = slot.anchor === 'middle' && slot.dy < 0 ? ly + 0.3 * u : slot.anchor === 'middle' ? ly - it.size : ly - it.size * 0.3;
      const ang = Math.atan2(ty - it.y, tx - it.x);
      leader = {
        x1: it.x + Math.cos(ang) * (it.r + 0.2 * u),
        y1: it.y + Math.sin(ang) * (it.r + 0.2 * u),
        x2: tx,
        y2: ty,
      };
    }
    return { ...slot, leader };
  };

  // Final sweep with slightly wider boxes than the placement estimate: rendered text
  // can be a little wider than estimated, and the relaxation can move labels together.
  const finalBox = (it: Item): Box => {
    const ci = choice.get(it.id) ?? 0;
    const b = cands.get(it.id)![ci]!.box;
    const pad = (b.x2 - b.x1) * 0.06;
    return { x1: b.x1 - pad, y1: b.y1, x2: b.x2 + pad, y2: b.y2 };
  };
  for (let pass = 0; pass < items.length; pass++) {
    const shown = orderItems.filter((it) => labelled.has(it.id));
    let dropped = false;
    outer: for (let i = 0; i < shown.length; i++) {
      for (let j = i + 1; j < shown.length; j++) {
        if (hits(finalBox(shown[i]!), finalBox(shown[j]!))) {
          // shown is in priority order, so j is the less important label.
          if (shown[j]!.member || shown[j]!.here) continue;
          labelled.delete(shown[j]!.id);
          dropped = true;
          break outer;
        }
      }
    }
    if (!dropped) break;
  }

  const stops: MapStop[] = items.map((it) => {
    const s = it.stop!;
    return {
      key: 'place:' + s.slug,
      slug: s.slug,
      book: s.books[0] ?? 'I',
      order: 0,
      name: it.text,
      x: it.x,
      y: it.y,
      approximate: s.approximate,
      main: it.here ? true : s.main,
      offRoute: it.here ? false : s.offRoute,
      mentioned: it.here ? false : s.mentioned,
      r: it.marker ?? (it.here ? 1.9 * u : (s.main ? 1.35 : 0.9) * u),
      fontSize: it.size,
      label: labelFor(it),
      here: it.here,
      hideLabel: !labelled.has(it.id),
      ...(it.member ? { member: true } : {}),
      ...(it.href ? { href: it.href } : {}),
    };
  });
  // Draw the place itself last so its marker sits on top.
  stops.sort((a, b) => Number(a.here ?? false) - Number(b.here ?? false));

  const scaleKm = scaleBarKm(view);
  return { view, u, stops, events: [], scaleKm, scaleUnits: kmToUnits(scaleKm) };
}

/**
 * Build the zoomed map for a place, or null when the place has no coordinates
 * (neither a linked map stop nor `summary.coordinates`).
 */
export async function buildPlaceMap(input: PlaceMapInput): Promise<PlaceMap | null> {
  const data = await mapData();
  const own = data.byPlace.get(input.slug) ?? data.stops.find((s) => s.slug === input.slug);
  const centre = own ? { x: own.x, y: own.y } : input.coordinates ? project(input.coordinates.lat, input.coordinates.lon) : null;
  if (!centre) return null;

  const others = data.stops
    .filter((s) => s !== own)
    .map((s) => ({ s, need: widthNeeded(s.x - centre.x, s.y - centre.y), dist: Math.hypot(s.x - centre.x, s.y - centre.y) }))
    .sort((a, b) => a.need - b.need);
  // Zoom so that at least the three nearest stops fit, within limits.
  const third = others[2]?.need ?? MIN_WIDTH;
  const w = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, third));
  const h = w / ASPECT;
  const view: ViewBox = { x: centre.x - w / 2, y: centre.y - h / 2, w, h };
  const u = w / 100;

  const items: Item[] = [];
  const focus: StopPoint = own ?? {
    slug: input.slug,
    name: input.name,
    x: centre.x,
    y: centre.y,
    approximate: false,
    main: true,
    offRoute: false,
    mentioned: false,
    books: [],
  };
  const focusR = 1.9 * u;
  items.push({
    id: focus.slug,
    stop: focus,
    x: centre.x,
    y: centre.y,
    r: focus.approximate ? focusR + 0.45 * u : focusR,
    text: focus.name,
    size: HERE_LABEL_SIZE * u,
    bold: true,
    priority: -1,
    dist: 0,
    here: true,
  });

  const visible = others.filter((o) => inView({ x: o.s.x, y: o.s.y }, view, 1.5 * u)).sort((a, b) => a.dist - b.dist);
  visible.forEach((o, i) => {
    const r = (o.s.main ? 1.35 : 0.9) * u;
    items.push({
      id: o.s.slug,
      stop: o.s,
      x: o.s.x,
      y: o.s.y,
      r: o.s.approximate ? r + 0.45 * u : r,
      text: o.s.name,
      size: LABEL_SIZE * u,
      bold: o.s.main,
      priority: i,
      dist: o.dist,
      here: false,
    });
  });

  // Wider crops get fewer labels: the place itself, then the nearest stops.
  const labelBudget = w <= 260 ? 10 : w <= 420 ? 8 : 6;
  const mapped = layoutLocalMap(data, view, items, labelBudget);

  const book = own?.books[0];
  const mapaHref = own && book ? `/mapa?tom=${book}&stop=${encodeURIComponent(own.slug)}` : '/mapa';

  return {
    view: mapped,
    mapaHref,
    name: focus.name,
    stopSlugs: mapped.stops.map((s) => s.slug),
  };
}

export interface RegionMapInput {
  members: PlaceMapInput[];
  featuredId?: string;
}

/** A shared-map crop fitted around all places of one region on the /miejsca index. */
export async function buildRegionMap(input: RegionMapInput): Promise<MapCanvasView | null> {
  const data = await mapData();
  const points = input.members.flatMap((member) => {
    const own = data.byPlace.get(member.slug) ?? data.stops.find((s) => s.slug === member.slug);
    const p = member.coordinates ? project(member.coordinates.lat, member.coordinates.lon) : own ? { x: own.x, y: own.y } : null;
    if (!p) return [];
    const stop: StopPoint = {
      slug: member.slug,
      place: member.slug,
      name: member.name,
      x: p.x,
      y: p.y,
      approximate: own?.approximate ?? false,
      main: true,
      offRoute: false,
      mentioned: false,
      books: own?.books ?? [],
    };
    return [{ stop, featured: member.slug === input.featuredId }];
  });
  if (points.length === 0) return null;

  const xs = points.map((p) => p.stop.x);
  const ys = points.map((p) => p.stop.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  // Leave room around the outer markers for their labels and the scale bar.
  const w = Math.max(MIN_WIDTH, (maxX - minX) / 0.62, ((maxY - minY) * ASPECT) / 0.64);
  const h = w / ASPECT;
  const u = w / 100;
  const view: ViewBox = {
    x: (minX + maxX) / 2 - w / 2,
    y: (minY + maxY) / 2 - h / 2,
    w,
    h,
  };

  const items: Item[] = points.map(({ stop, featured }, index) => {
    const marker = (featured ? 1.9 : 1.45) * u;
    return {
      id: stop.slug,
      stop,
      x: stop.x,
      y: stop.y,
      r: featured ? marker + 1.1 * u : stop.approximate ? marker + 0.45 * u : marker,
      marker,
      text: stop.name,
      size: (featured ? HERE_LABEL_SIZE : 3.2) * u,
      bold: true,
      priority: featured ? -1 : index,
      dist: 0,
      here: featured,
      member: !featured,
      href: '/miejsca/' + stop.slug,
    };
  });
  return layoutLocalMap(data, view, items, items.length);
}

export { KM_PER_UNIT };
