import type { FamilyTreeData, Person } from '../types/family';

export type ZoomTier = 'macro' | 'surname' | 'name' | 'standard' | 'detail';

export function getZoomTier(zoom: number): ZoomTier {
  if (zoom <= 0.35) return 'macro';
  if (zoom <= 0.55) return 'surname';
  if (zoom <= 0.75) return 'name';
  if (zoom <= 1.15) return 'standard';
  return 'detail';
}

export type LayoutMode = 'desktop' | 'tablet' | 'mobile';

export function getLayoutMode(viewportWidth: number): LayoutMode {
  if (viewportWidth < 640) return 'mobile';
  if (viewportWidth < 1024) return 'tablet';
  return 'desktop';
}

export interface LayoutMetrics {
  mode: LayoutMode;
  cardWidth: number;
  cardHeight: number;
  hGap: number;
  vGap: number;
  labelGutter: number;
  canvasPadding: number;
}

export function getLayoutMetrics(mode: LayoutMode): LayoutMetrics {
  if (mode === 'mobile') {
    return {
      mode,
      cardWidth: 178,
      cardHeight: 206,
      hGap: 56,
      vGap: 128,
      labelGutter: 104,
      canvasPadding: 36,
    };
  }
  if (mode === 'tablet') {
    return {
      mode,
      cardWidth: 208,
      cardHeight: 202,
      hGap: 76,
      vGap: 144,
      labelGutter: 218,
      canvasPadding: 56,
    };
  }
  return {
    mode,
    cardWidth: 244,
    cardHeight: 238,
    hGap: 96,
    vGap: 156,
    labelGutter: 238,
    canvasPadding: 90,
  };
}

export const CARD_WIDTH = 244;
export const CARD_HEIGHT = 238;
export const H_GAP = 96;
export const V_GAP = 156;
export const LABEL_GUTTER = 248;
export const CANVAS_PADDING = 90;

export type TreeBranch = 'root' | 'paternal' | 'maternal' | 'unlinked';

export interface LayoutNode {
  nodeKey: string;
  personId: string;
  person: Person;
  generation: number; // -1 = children of root, 0 = root & siblings/spouses, 1 = parents, 2 = grandparents..., -99 = unlinked
  branch: TreeBranch;
  x: number;
  y: number;
  width: number;
  height: number;
  hasParents: boolean;
  hasProposedParent: boolean;
  isCollapsed: boolean;
  isCommonAncestor: boolean;
  isRootPerson?: boolean;
  isSpouseNode?: boolean;
}

export interface LayoutEdge {
  id: string;
  fromNodeKey: string; // child (lower)
  toNodeKey: string; // parent or union (upper)
  childPersonId: string;
  linkType: 'father' | 'mother' | 'both';
  linkProposed: boolean;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  bendY: number; // horizontal routing Y safely inside the gap between rows
  proposed: boolean;
  branch: Exclude<TreeBranch, 'unlinked'>;
}

export interface SpouseEdge {
  id: string;
  personAKey: string;
  personBKey: string;
  personAId: string;
  personBId: string;
  leftX: number;
  rightX: number;
  y: number;
  unionX: number;
  unionY: number;
  cardBottomY: number;
  style: 'direct' | 'bracket';
  linkProposed: boolean;
  proposed: boolean;
  branch: Exclude<TreeBranch, 'unlinked'>;
}

export interface GenerationRow {
  generation: number;
  numberLabel: string;
  fullLabel: string;
  shortLabel: string;
  y: number;
  height: number;
}

export interface UnlinkedZone {
  dividerX: number;
  x: number;
  y: number;
  width: number;
  height: number;
  count: number;
}

export interface TreeLayoutResult {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  spouseEdges: SpouseEdge[];
  rows: GenerationRow[];
  unlinkedZone: UnlinkedZone | null;
  width: number;
  height: number;
  rootNode: LayoutNode | null;
}

const GENERATION_TITLES: Array<{ full: string; short: string }> = [
  { full: 'PERSONA INICIAL', short: 'INICIO' },
  { full: 'PADRES', short: 'PADRES' },
  { full: 'ABUELOS', short: 'ABUELOS' },
  { full: 'BISABUELOS', short: 'BISABUELOS' },
  { full: 'TATARABUELOS', short: 'TATARAB.' },
  { full: 'TRASABUELOS', short: '6ª GEN.' },
  { full: '7ª GENERACIÓN', short: '7ª GEN.' },
  { full: '8ª GENERACIÓN', short: '8ª GEN.' },
];

export function getGenerationMeta(gen: number): {
  numberLabel: string;
  fullLabel: string;
  shortLabel: string;
} {
  if (gen < 0) {
    return { numberLabel: '00', fullLabel: 'DESCENDIENTES', shortLabel: 'HIJOS' };
  }
  const num = String(gen + 1).padStart(2, '0');
  const found = GENERATION_TITLES[gen];
  if (found) {
    return { numberLabel: num, fullLabel: found.full, shortLabel: found.short };
  }
  return {
    numberLabel: num,
    fullLabel: `${gen + 1}ª GENERACIÓN`,
    shortLabel: `${gen + 1}ª GEN.`,
  };
}

export function extractYear(dateStr?: string): string {
  if (!dateStr) return '';
  const s = dateStr.trim();
  if (!s) return '';

  // Only shorten strict exact calendar dates (YYYY-MM-DD / DD/MM/YYYY) to their year on compact cards;
  // preserve any free-form text, intervals ("1890-1895", "entre 1890 y 1895"), notes, or custom formats as-is.
  const isoExact = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoExact) return isoExact[1];

  const euExact = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (euExact) return euExact[3];

  return s;
}

/**
 * Returns a numeric YYYYMMDD sort key so older people sort first (left) and younger people sort last (right).
 */
export function parseBirthDateSortKey(dateStr?: string): number {
  if (!dateStr || !dateStr.trim()) return Number.POSITIVE_INFINITY;
  const s = dateStr.trim();

  // ISO: YYYY-MM-DD or YYYY/MM/DD
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    return Number(iso[1]) * 10000 + Number(iso[2]) * 100 + Number(iso[3]);
  }

  // European: DD/MM/YYYY or DD-MM-YYYY
  const eu = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (eu) {
    return Number(eu[3]) * 10000 + Number(eu[2]) * 100 + Number(eu[1]);
  }

  // Year only or approximate ("c. 1898", "1954")
  const yr = s.match(/\b(1[0-9]{3}|20[0-9]{2})\b/);
  if (yr) {
    return Number(yr[1]) * 10000;
  }

  return Number.POSITIVE_INFINITY;
}

export function compareByBirthDateAsc(a: Person, b: Person): number {
  const ka = parseBirthDateSortKey(a.birthDate);
  const kb = parseBirthDateSortKey(b.birthDate);
  if (ka !== kb) return ka - kb;
  return getFullName(a).localeCompare(getFullName(b));
}

export function getSpouses(data: FamilyTreeData, person: Person): Person[] {
  const orderedIds: string[] = [];
  const seen = new Set<string>([person.id]);

  const addIfValid = (id?: string | null) => {
    if (!id || seen.has(id) || !data.people[id]) return;
    seen.add(id);
    orderedIds.push(id);
  };

  // 1. Explicit spouseIds on person
  for (const sid of person.spouseIds || []) {
    addIfValid(sid);
  }

  // 2. Reverse spouseIds on other people
  for (const other of Object.values(data.people)) {
    if (other.spouseIds?.includes(person.id)) {
      addIfValid(other.id);
    }
  }

  // 3. Co-parents discovered through shared children
  const coParents: Person[] = [];
  for (const child of Object.values(data.people)) {
    if (child.fatherId === person.id && child.motherId && !seen.has(child.motherId)) {
      const m = data.people[child.motherId];
      if (m) {
        seen.add(m.id);
        coParents.push(m);
      }
    } else if (child.motherId === person.id && child.fatherId && !seen.has(child.fatherId)) {
      const f = data.people[child.fatherId];
      if (f) {
        seen.add(f.id);
        coParents.push(f);
      }
    }
  }
  coParents.sort(compareByBirthDateAsc);

  return [
    ...orderedIds.map((id) => data.people[id]).filter(Boolean),
    ...coParents,
  ];
}

export function getSiblings(data: FamilyTreeData, person: Person): Person[] {
  const directSibIds = new Set(person.siblingIds || []);
  return Object.values(data.people)
    .filter((other) => {
      if (other.id === person.id) return false;
      const sameFather = Boolean(person.fatherId && other.fatherId === person.fatherId);
      const sameMother = Boolean(person.motherId && other.motherId === person.motherId);
      const explicitSibling =
        directSibIds.has(other.id) || Boolean(other.siblingIds?.includes(person.id));
      return sameFather || sameMother || explicitSibling;
    })
    .sort(compareByBirthDateAsc);
}

export function formatLifespan(person: Person): string {
  const b = extractYear(person.birthDate);
  const d = extractYear(person.deathDate);
  if (b && d) return `${b} – ${d}`;
  if (b) return `n. ${b}`;
  if (d) return `† ${d}`;
  return '';
}

export function formatFullLifespan(person: Person): string {
  const b = (person.birthDate || '').trim();
  const d = (person.deathDate || '').trim();
  if (b && d) return `${b} – ${d}`;
  if (b) return `n. ${b}`;
  if (d) return `† ${d}`;
  return '';
}

export function getFullName(person: Person): string {
  return (
    [person.firstName, person.lastName, person.secondLastName].filter(Boolean).join(' ').trim() ||
    'Sin nombre'
  );
}

const SURNAME_PARTICLES = new Set([
  'de',
  'del',
  'la',
  'las',
  'los',
  'y',
  'e',
  'i',
  'da',
  'do',
  'dos',
  'das',
  'san',
  'santa',
  'van',
  'von',
]);

export function splitSurnames(person: Person): [string, string] {
  const firstLast = (person.lastName || '').trim();
  const secondLast = (person.secondLastName || '').trim();

  if (secondLast) {
    return [firstLast, secondLast];
  }

  if (!firstLast) {
    return [(person.firstName || 'Sin apellido').trim(), ''];
  }

  const tokens = firstLast.split(/\s+/);
  if (tokens.length === 1) {
    return [tokens[0], ''];
  }

  // Group leading particles with the following word (e.g. "de Pablo", "de la Torre")
  const chunks: string[] = [];
  let buffer: string[] = [];
  for (const token of tokens) {
    buffer.push(token);
    if (!SURNAME_PARTICLES.has(token.toLowerCase())) {
      chunks.push(buffer.join(' '));
      buffer = [];
    }
  }
  if (buffer.length > 0) {
    if (chunks.length > 0) {
      chunks[chunks.length - 1] = `${chunks[chunks.length - 1]} ${buffer.join(' ')}`;
    } else {
      chunks.push(buffer.join(' '));
    }
  }

  if (chunks.length <= 1) {
    return [chunks[0] || firstLast, ''];
  }
  if (chunks.length === 2) {
    return [chunks[0], chunks[1]];
  }

  // Handle compound Spanish surnames like "López de Pablo Marzoa" vs "Marzoa López de Pablo"
  const startsWithParticle = (chunk: string) =>
    SURNAME_PARTICLES.has(chunk.split(/\s+/)[0].toLowerCase());

  if (startsWithParticle(chunks[1])) {
    return [`${chunks[0]} ${chunks[1]}`, chunks.slice(2).join(' ')];
  }
  return [chunks[0], chunks.slice(1).join(' ')];
}

export function getPrimarySurname(person: Person): string {
  return splitSurnames(person)[0];
}

export function getInitials(person: Person): string {
  const firstTokens = (person.firstName || '').trim().split(/\s+/).filter(Boolean);
  const [firstSurname, secondSurname] = splitSurnames(person);

  const firstLetter = (text: string) => {
    const words = text.trim().split(/\s+/).filter(Boolean);
    // Prefer first non-particle word for surnames like "de Noboa" -> "N"
    const significant =
      words.find((w) => !SURNAME_PARTICLES.has(w.toLowerCase())) || words[0] || '';
    const clean = significant.replace(/^[^a-zA-ZÀ-ÿ0-9]+/, '');
    return clean ? clean[0].toUpperCase() : '';
  };

  const parts: string[] = [];
  if (firstTokens.length > 0) {
    parts.push(firstLetter(firstTokens[0]));
  }
  if (person.lastName?.trim()) {
    const s1 = firstLetter(firstSurname);
    if (s1) parts.push(s1);
    const s2 = firstLetter(secondSurname);
    if (s2 && parts.length < 3) parts.push(s2);
  } else if (firstTokens.length > 1) {
    const f2 = firstLetter(firstTokens[1]);
    if (f2) parts.push(f2);
  }

  return parts.join('') || '?';
}

function couplePairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
}

interface PositionedRowEntry {
  person: Person;
  isPrimary: boolean;
  isSpouse: boolean;
  spouseOfId?: string;
  isPinnedAnchor?: boolean;
  coupleKey: string; // used to insert extra visual spacing between different parent-couple groups
}

interface RowEntriesLayout {
  relXs: number[];
  relYs: number[];
  width: number;
  isStaggered: boolean;
}

interface InternalTreeNode {
  nodeKey: string;
  personId: string;
  person: Person;
  generation: number;
  branch: Exclude<TreeBranch, 'unlinked'>;
  parents: InternalTreeNode[]; // ordered left-to-right: [...fatherExtraSpouses, father, mother, ...motherExtraSpouses]
  parentCouples: Array<[string, string]>; // pairs of parent personIds who are spouses
  rowEntries: PositionedRowEntry[]; // cards rendered at this node's generation (siblings + their spouses)
  rowRelXs: number[]; // relative X of each entry in rowEntries
  rowRelYs: number[]; // relative Y offset of each entry in rowEntries (0 or staggerYOffset)
  isStaggered: boolean; // true when >4 siblings are staggered across 2 vertical tiers
  hasParents: boolean;
  hasProposedParent: boolean;
  isCollapsed: boolean;
  isSpouseNode: boolean;
  steppedPrimary: boolean; // true when this primary person sits on the dedicated couple sub-tier below siblings
  steppedX: number; // X coordinate on the stepped sub-tier when steppedPrimary is true
  subtreeWidth: number;
  groupWidth: number;
  groupLeftX: number;
  xCenter: number;
}

function expandEntriesWithSpouses(
  entries: PositionedRowEntry[],
  data: FamilyTreeData,
  excludedIds: Set<string>,
  skipPersonIds: Set<string> = new Set()
): PositionedRowEntry[] {
  const result: PositionedRowEntry[] = [];
  const usedIds = new Set<string>([...excludedIds, ...entries.map((e) => e.person.id)]);

  for (const entry of entries) {
    result.push(entry);
    if (entry.isSpouse || skipPersonIds.has(entry.person.id)) continue;

    const spouses = getSpouses(data, entry.person);
    for (const sp of spouses) {
      if (usedIds.has(sp.id)) continue;
      usedIds.add(sp.id);
      result.push({
        person: sp,
        isPrimary: false,
        isSpouse: true,
        spouseOfId: entry.person.id,
        coupleKey: entry.coupleKey,
      });
    }
  }
  return result;
}

function isAdjacentCouplePair(a: PositionedRowEntry, b: PositionedRowEntry): boolean {
  if (a.coupleKey === 'root-cluster' && b.coupleKey === 'root-cluster') return true;
  if (b.spouseOfId && b.spouseOfId === a.person.id) return true;
  if (a.spouseOfId && a.spouseOfId === b.person.id) return true;
  if (a.spouseOfId && b.spouseOfId && a.spouseOfId === b.spouseOfId) return true;
  return false;
}

function computeRowWidth(
  entries: PositionedRowEntry[],
  cardWidth: number,
  hGap: number,
  groupGap: number,
  coupleGap: number
): number {
  if (entries.length === 0) return 0;
  let w = entries.length * cardWidth;
  for (let i = 1; i < entries.length; i++) {
    const isCouplePair = isAdjacentCouplePair(entries[i - 1], entries[i]);
    const differentGroup =
      entries[i].coupleKey !== entries[i - 1].coupleKey &&
      !entries[i].isSpouse &&
      !entries[i - 1].isSpouse;
    w += isCouplePair ? coupleGap : differentGroup ? groupGap : hGap;
  }
  return w;
}

function computeRowPositions(
  entries: PositionedRowEntry[],
  startX: number,
  cardWidth: number,
  hGap: number,
  groupGap: number,
  coupleGap: number
): number[] {
  const xs: number[] = [];
  let cursor = startX;
  for (let i = 0; i < entries.length; i++) {
    if (i > 0) {
      const isCouplePair = isAdjacentCouplePair(entries[i - 1], entries[i]);
      const differentGroup =
        entries[i].coupleKey !== entries[i - 1].coupleKey &&
        !entries[i].isSpouse &&
        !entries[i - 1].isSpouse;
      cursor += isCouplePair ? coupleGap : differentGroup ? groupGap : hGap;
    }
    xs.push(cursor);
    cursor += cardWidth;
  }
  return xs;
}

/**
 * Lays out a row of entries (siblings + adjacent spouses).
 * When there are more than 4 siblings, staggers non-pinned sibling units across 2 vertical tiers
 * so the row is much more compact horizontally with zero card overlaps.
 */
function layoutRowEntries(
  entries: PositionedRowEntry[],
  cardWidth: number,
  hGap: number,
  groupGap: number,
  coupleGap: number,
  staggerYOffset: number
): RowEntriesLayout {
  if (entries.length === 0) {
    return { relXs: [], relYs: [], width: 0, isStaggered: false };
  }

  const siblingCount = entries.filter((e) => !e.isSpouse).length;
  if (siblingCount <= 4) {
    const relXs = computeRowPositions(entries, 0, cardWidth, hGap, groupGap, coupleGap);
    const width = relXs.length > 0 ? relXs[relXs.length - 1] + cardWidth : 0;
    return {
      relXs,
      relYs: entries.map(() => 0),
      width,
      isStaggered: false,
    };
  }

  // Group entries into contiguous movable units:
  // - Pinned anchor cluster (e.g., [Carmen Victoria, Antonio] or [Josefa]) stays on tier 0
  // - Each non-pinned sibling + its adjacent spouse(s) moves together on the same tier
  interface RowUnit {
    indices: number[];
    pinned: boolean;
    hasPrimaryChild: boolean;
    width: number;
    innerRelXs: number[];
  }

  const units: RowUnit[] = [];
  let i = 0;
  while (i < entries.length) {
    if (entries[i].isPinnedAnchor) {
      const idxs: number[] = [];
      while (i < entries.length && entries[i].isPinnedAnchor) {
        idxs.push(i);
        i += 1;
      }
      const subEntries = idxs.map((idx) => entries[idx]);
      const innerRelXs = computeRowPositions(subEntries, 0, cardWidth, hGap, groupGap, coupleGap);
      units.push({
        indices: idxs,
        pinned: true,
        hasPrimaryChild: subEntries.some((e) => !e.isSpouse && Boolean(e.person.isPrimaryChild)),
        width: innerRelXs[innerRelXs.length - 1] + cardWidth,
        innerRelXs,
      });
    } else {
      const idxs: number[] = [i];
      const sibId = entries[i].person.id;
      i += 1;
      while (
        i < entries.length &&
        !entries[i].isPinnedAnchor &&
        entries[i].isSpouse &&
        entries[i].spouseOfId === sibId
      ) {
        idxs.push(i);
        i += 1;
      }
      const subEntries = idxs.map((idx) => entries[idx]);
      const innerRelXs = computeRowPositions(subEntries, 0, cardWidth, hGap, groupGap, coupleGap);
      units.push({
        indices: idxs,
        pinned: false,
        hasPrimaryChild: subEntries.some((e) => !e.isSpouse && Boolean(e.person.isPrimaryChild)),
        width: innerRelXs[innerRelXs.length - 1] + cardWidth,
        innerRelXs,
      });
    }
  }

  // Choose tier parity so a marked primaryChild (if any) stays on the upper tier (tier 0)
  const nonPinnedUnits = units.filter((u) => !u.pinned);
  const primaryNonPinnedIdx = nonPinnedUnits.findIndex((u) => u.hasPrimaryChild);
  const parityFlip = primaryNonPinnedIdx >= 0 && primaryNonPinnedIdx % 2 === 1 ? 1 : 0;

  const relXs = new Array<number>(entries.length).fill(0);
  const relYs = new Array<number>(entries.length).fill(0);

  let cursor0 = 0;
  let cursor1 = 0;
  let lastTier0Right = 0;
  let hasTier0Unit = false;
  let staggerIdx = 0;

  for (let uIdx = 0; uIdx < units.length; uIdx++) {
    const unit = units[uIdx];
    let ux: number;
    let uy: number;

    if (unit.pinned) {
      if (uIdx === 0) {
        // Pinned on the LEFT edge (e.g. Josefa): reserve clean space before staggered siblings
        ux = 0;
        uy = 0;
        lastTier0Right = unit.width;
        hasTier0Unit = true;
        cursor0 = unit.width + hGap;
        cursor1 = unit.width + hGap;
      } else {
        // Pinned on the RIGHT edge (e.g. Carmen Victoria + Antonio): clear both tiers so no sibling protrudes underneath
        ux = Math.max(cursor0, cursor1);
        uy = 0;
        lastTier0Right = ux + unit.width;
        hasTier0Unit = true;
        cursor0 = ux + unit.width + hGap;
        cursor1 = Math.max(cursor1, ux + unit.width + hGap);
      }
    } else {
      const tier = (staggerIdx + parityFlip) % 2;
      if (tier === 0) {
        ux = cursor0;
        uy = 0;
        lastTier0Right = ux + unit.width;
        hasTier0Unit = true;
        cursor0 = ux + unit.width + hGap;
      } else {
        // Align the lower-tier sibling's vertical connector (ux + cardWidth / 2) dead-center
        // in the empty hGap corridor right after the previous upper-tier unit so the line
        // NEVER crosses behind any upper card or spouse bar!
        const desiredConnectorX = hasTier0Unit
          ? lastTier0Right + hGap / 2
          : cursor1 + cardWidth / 2;
        ux = Math.max(cursor1, Math.round(desiredConnectorX - cardWidth / 2));
        uy = staggerYOffset;

        const actualConnectorX = ux + cardWidth / 2;
        cursor1 = ux + unit.width + hGap;
        // Guarantee the next upper-tier unit starts strictly to the right of this connector corridor
        cursor0 = Math.max(cursor0, Math.round(actualConnectorX + hGap / 2));
      }
      staggerIdx += 1;
    }

    unit.indices.forEach((entryIdx, k) => {
      relXs[entryIdx] = ux + unit.innerRelXs[k];
      relYs[entryIdx] = uy;
    });
  }

  const maxRight = relXs.reduce((acc, x) => Math.max(acc, x + cardWidth), 0);
  return {
    relXs,
    relYs,
    width: maxRight,
    isStaggered: true,
  };
}

/**
 * Orders siblings so children of the same parent couple stay grouped together,
 * aligned left-to-right with the horizontal order of their parents above.
 */
function orderSiblingsByParentSlots(
  siblings: Person[],
  parentIdsInOrder: string[]
): PositionedRowEntry[] {
  const indexById = new Map<string, number>();
  parentIdsInOrder.forEach((id, idx) => indexById.set(id, idx));

  const scoreForPerson = (p: Person): number => {
    const fIdx = p.fatherId !== null && p.fatherId !== undefined ? indexById.get(p.fatherId) : undefined;
    const mIdx = p.motherId !== null && p.motherId !== undefined ? indexById.get(p.motherId) : undefined;
    if (fIdx !== undefined && mIdx !== undefined) return (fIdx + mIdx) / 2;
    if (fIdx !== undefined) return fIdx;
    if (mIdx !== undefined) return mIdx;
    return Number.POSITIVE_INFINITY;
  };

  const sorted = [...siblings].sort((a, b) => {
    const sa = scoreForPerson(a);
    const sb = scoreForPerson(b);
    if (sa !== sb) return sa - sb;
    const ca = `${a.fatherId || ''}|${a.motherId || ''}`;
    const cb = `${b.fatherId || ''}|${b.motherId || ''}`;
    if (ca !== cb) return ca.localeCompare(cb);
    return compareByBirthDateAsc(a, b);
  });

  return sorted.map((p) => ({
    person: p,
    isPrimary: false,
    isSpouse: false,
    coupleKey: `${p.fatherId || ''}|${p.motherId || ''}`,
  }));
}

/**
 * Collects all person IDs reachable in the uncollapsed main tree from rootPerson.
 * Used to determine which people are truly unlinked/disconnected (never counting collapsed ancestors).
 */
function collectAllConnectedPersonIds(data: FamilyTreeData, maxDepth: number): Set<string> {
  const rootPerson = data.people[data.rootPersonId];
  const connected = new Set<string>();
  if (!rootPerson) return connected;

  const rootSibs = getSiblings(data, rootPerson);
  const rootSpouses = getSpouses(data, rootPerson);
  const gen0Ids = new Set<string>([
    rootPerson.id,
    ...rootSibs.map((s) => s.id),
    ...rootSpouses.map((s) => s.id),
  ]);
  for (const sib of rootSibs) {
    for (const sp of getSpouses(data, sib)) {
      connected.add(sp.id);
    }
  }
  for (const id of gen0Ids) connected.add(id);

  // Gen -1 children of Gen 0 (and their spouses)
  for (const p of Object.values(data.people)) {
    if (
      !gen0Ids.has(p.id) &&
      ((p.fatherId && gen0Ids.has(p.fatherId)) || (p.motherId && gen0Ids.has(p.motherId)))
    ) {
      connected.add(p.id);
      for (const sp of getSpouses(data, p)) {
        connected.add(sp.id);
      }
    }
  }

  function walk(
    person: Person,
    generation: number,
    ancestorsInPath: Set<string>,
    includeSiblings: boolean
  ) {
    connected.add(person.id);
    if (includeSiblings) {
      for (const sib of getSiblings(data, person)) {
        connected.add(sib.id);
        for (const sp of getSpouses(data, sib)) {
          connected.add(sp.id);
        }
      }
    }
    if (generation >= maxDepth) return;

    const nextAncestors = new Set(ancestorsInPath);
    nextAncestors.add(person.id);

    const father = person.fatherId ? data.people[person.fatherId] : undefined;
    const mother = person.motherId ? data.people[person.motherId] : undefined;

    if (father && !nextAncestors.has(father.id)) {
      for (const sp of getSpouses(data, father)) {
        if (sp.id !== mother?.id && !nextAncestors.has(sp.id)) {
          walk(sp, generation + 1, nextAncestors, false);
        }
      }
      walk(father, generation + 1, nextAncestors, true);
    }

    if (mother && !nextAncestors.has(mother.id)) {
      walk(mother, generation + 1, nextAncestors, true);
      for (const sp of getSpouses(data, mother)) {
        if (sp.id !== father?.id && !nextAncestors.has(sp.id)) {
          walk(sp, generation + 1, nextAncestors, false);
        }
      }
    }
  }

  walk(rootPerson, 0, new Set(), true);

  // Include collateral descendants (and their spouses) of anyone already connected in the main tree
  let addedDescendant = true;
  while (addedDescendant) {
    addedDescendant = false;
    for (const p of Object.values(data.people)) {
      if (connected.has(p.id)) continue;
      if ((p.fatherId && connected.has(p.fatherId)) || (p.motherId && connected.has(p.motherId))) {
        connected.add(p.id);
        addedDescendant = true;
        for (const sp of getSpouses(data, p)) {
          connected.add(sp.id);
        }
      }
    }
  }

  return connected;
}

export function buildBottomUpLayout(
  data: FamilyTreeData,
  collapsedKeys: Set<string>,
  mode: LayoutMode = 'desktop',
  maxDepth = 8
): TreeLayoutResult {
  const metrics = getLayoutMetrics(mode);
  const { cardWidth, cardHeight, hGap, vGap, labelGutter, canvasPadding } = metrics;
  const groupGap = Math.round(hGap * 1.9);
  const coupleGap = mode === 'mobile' ? 14 : mode === 'tablet' ? 18 : 22;
  const staggerYOffset = cardHeight + Math.round(vGap * 0.3);

  const rootPerson = data.people[data.rootPersonId];
  if (!rootPerson) {
    return {
      nodes: [],
      edges: [],
      spouseEdges: [],
      rows: [],
      unlinkedZone: null,
      width: 800,
      height: 600,
      rootNode: null,
    };
  }

  const personOccurrences = new Map<string, number>();
  let maxGen = 0;

  const rootSibs = getSiblings(data, rootPerson);
  const rootSpouses = getSpouses(data, rootPerson);
  const rootGenIds = new Set<string>([
    rootPerson.id,
    ...rootSibs.map((s) => s.id),
    ...rootSpouses.map((s) => s.id),
  ]);

  // Direct children of root, root's spouses, and root's siblings (shown in row -1 below Gen 0)
  const rootChildrenRaw = Object.values(data.people)
    .filter(
      (p) =>
        !rootGenIds.has(p.id) &&
        ((p.fatherId && rootGenIds.has(p.fatherId)) || (p.motherId && rootGenIds.has(p.motherId)))
    )
    .sort(compareByBirthDateAsc);

  // Pre-scan core ancestor/spouse IDs per generation (without non-primary siblings)
  // so pedigree-collapse siblings (e.g. a sibling of one parent who is married to the other parent's branch)
  // are never duplicated on the same generation row.
  const coreIdsByGen = new Map<number, Set<string>>();
  const addCoreId = (gen: number, id: string) => {
    let set = coreIdsByGen.get(gen);
    if (!set) {
      set = new Set<string>();
      coreIdsByGen.set(gen, set);
    }
    set.add(id);
  };
  const scanCore = (
    person: Person,
    generation: number,
    pathKey: string,
    ancestorsInPath: Set<string>
  ) => {
    addCoreId(generation, person.id);
    if (generation === 0) {
      for (const sp of getSpouses(data, person)) addCoreId(0, sp.id);
    }
    if (collapsedKeys.has(pathKey) || generation >= maxDepth) return;
    const nextAncestors = new Set(ancestorsInPath);
    nextAncestors.add(person.id);
    const added = new Set<string>();
    const f = person.fatherId ? data.people[person.fatherId] : undefined;
    const m = person.motherId ? data.people[person.motherId] : undefined;

    if (f && !nextAncestors.has(f.id)) {
      added.add(f.id);
      scanCore(f, generation + 1, `${pathKey}.F`, nextAncestors);
      for (const sp of getSpouses(data, f)) {
        if (sp.id !== m?.id && !nextAncestors.has(sp.id) && !added.has(sp.id)) {
          added.add(sp.id);
          if (!sp.fatherId && !sp.motherId) {
            addCoreId(generation + 1, sp.id);
          } else {
            scanCore(sp, generation + 1, `${pathKey}.FS.${sp.id}`, nextAncestors);
          }
        }
      }
    }
    if (m && !nextAncestors.has(m.id) && !added.has(m.id)) {
      added.add(m.id);
      scanCore(m, generation + 1, `${pathKey}.M`, nextAncestors);
      for (const sp of getSpouses(data, m)) {
        if (sp.id !== f?.id && !nextAncestors.has(sp.id) && !added.has(sp.id)) {
          added.add(sp.id);
          if (!sp.fatherId && !sp.motherId) {
            addCoreId(generation + 1, sp.id);
          } else {
            scanCore(sp, generation + 1, `${pathKey}.MS.${sp.id}`, nextAncestors);
          }
        }
      }
    }
  };
  scanCore(rootPerson, 0, 'root', new Set());

  const placedSiblingsByGen = new Map<number, Set<string>>();

  function buildSubtree(
    person: Person,
    generation: number,
    pathKey: string,
    branch: Exclude<TreeBranch, 'unlinked'>,
    ancestorsInPath: Set<string>,
    options: {
      includeSiblings: boolean;
      isSpouseNode?: boolean;
      pinEdge?: 'left' | 'right';
      embeddedExtraSpouses?: Person[];
      embeddedSpousesSide?: 'left' | 'right';
    } = { includeSiblings: true }
  ): InternalTreeNode {
    if (generation > maxGen) maxGen = generation;

    const father = person.fatherId ? data.people[person.fatherId] : undefined;
    const mother = person.motherId ? data.people[person.motherId] : undefined;
    const hasParents = Boolean(father || mother);
    const hasProposedParent = Boolean(
      (father && father.status === 'proposed') || (mother && mother.status === 'proposed')
    );

    const isCollapsed = collapsedKeys.has(pathKey);
    const parents: InternalTreeNode[] = [];
    const parentCouples: Array<[string, string]> = [];

    if (!isCollapsed && generation < maxDepth) {
      const nextAncestors = new Set(ancestorsInPath);
      nextAncestors.add(person.id);
      const addedParentIds = new Set<string>();

      const fatherBranch = generation === 0 ? 'paternal' : branch;
      const motherBranch = generation === 0 ? 'maternal' : branch;
      const hasFather = Boolean(father && !nextAncestors.has(father.id));
      const hasMother = Boolean(mother && !nextAncestors.has(mother.id));

      // Father and his extra spouses: always keep every married couple directly adjacent
      if (hasFather && father) {
        const fatherExtraSpouses = getSpouses(data, father).filter(
          (sp) => sp.id !== mother?.id && !nextAncestors.has(sp.id) && !addedParentIds.has(sp.id)
        );
        const embeddedFatherSpouses: Person[] = [];
        const separateFatherSpouses: Person[] = [];
        for (const sp of fatherExtraSpouses) {
          // Keep parentless extra spouses glued right beside father inside father's row
          if (!sp.fatherId && !sp.motherId) {
            addedParentIds.add(sp.id);
            embeddedFatherSpouses.push(sp);
            parentCouples.push(hasMother ? [sp.id, father.id] : [father.id, sp.id]);
          } else {
            separateFatherSpouses.push(sp);
          }
        }

        if (hasMother) {
          // Mother sits on father's right -> separate extra spouses go on father's left
          for (const sp of [...separateFatherSpouses].reverse()) {
            addedParentIds.add(sp.id);
            parents.push(
              buildSubtree(sp, generation + 1, `${pathKey}.FS.${sp.id}`, fatherBranch, nextAncestors, {
                includeSiblings: false,
                isSpouseNode: true,
              })
            );
            parentCouples.push([sp.id, father.id]);
          }
        }

        const shouldPinFatherRight = hasMother || fatherExtraSpouses.length > 0;
        addedParentIds.add(father.id);
        parents.push(
          buildSubtree(father, generation + 1, `${pathKey}.F`, fatherBranch, nextAncestors, {
            includeSiblings: true,
            pinEdge: shouldPinFatherRight ? 'right' : undefined,
            embeddedExtraSpouses: embeddedFatherSpouses,
            embeddedSpousesSide: hasMother ? 'left' : 'right',
          })
        );

        if (!hasMother) {
          // No mother -> place separate extra spouses directly to the RIGHT of father (adjacent to pinned right edge)
          for (const sp of separateFatherSpouses) {
            addedParentIds.add(sp.id);
            parents.push(
              buildSubtree(sp, generation + 1, `${pathKey}.FS.${sp.id}`, fatherBranch, nextAncestors, {
                includeSiblings: false,
                isSpouseNode: true,
              })
            );
            parentCouples.push([father.id, sp.id]);
          }
        }
      }

      if (hasMother && mother && !addedParentIds.has(mother.id)) {
        const motherExtraSpouses = getSpouses(data, mother).filter(
          (sp) => sp.id !== father?.id && !nextAncestors.has(sp.id) && !addedParentIds.has(sp.id)
        );
        const embeddedMotherSpouses: Person[] = [];
        const separateMotherSpouses: Person[] = [];
        for (const sp of motherExtraSpouses) {
          if (!sp.fatherId && !sp.motherId) {
            addedParentIds.add(sp.id);
            embeddedMotherSpouses.push(sp);
            parentCouples.push([mother.id, sp.id]);
          } else {
            separateMotherSpouses.push(sp);
          }
        }

        if (!hasFather) {
          // No father -> place separate extra spouses directly to the LEFT of mother (adjacent to pinned left edge)
          for (const sp of [...separateMotherSpouses].reverse()) {
            addedParentIds.add(sp.id);
            parents.push(
              buildSubtree(sp, generation + 1, `${pathKey}.MS.${sp.id}`, motherBranch, nextAncestors, {
                includeSiblings: false,
                isSpouseNode: true,
              })
            );
            parentCouples.push([sp.id, mother.id]);
          }
        }

        const shouldPinMotherLeft = hasFather || motherExtraSpouses.length > 0;
        addedParentIds.add(mother.id);
        parents.push(
          buildSubtree(mother, generation + 1, `${pathKey}.M`, motherBranch, nextAncestors, {
            includeSiblings: true,
            pinEdge: shouldPinMotherLeft ? 'left' : undefined,
            embeddedExtraSpouses: embeddedMotherSpouses,
            embeddedSpousesSide: 'right',
          })
        );
        if (hasFather && father) {
          parentCouples.push([father.id, mother.id]);
        }

        if (hasFather) {
          // Mother's other spouses with parents placed on the RIGHT of mother
          for (const sp of separateMotherSpouses) {
            addedParentIds.add(sp.id);
            parents.push(
              buildSubtree(sp, generation + 1, `${pathKey}.MS.${sp.id}`, motherBranch, nextAncestors, {
                includeSiblings: false,
                isSpouseNode: true,
              })
            );
            parentCouples.push([mother.id, sp.id]);
          }
        }
      }
    }

    // Build this node's horizontal row entries (siblings grouped by parent couple, plus root's spouses on Gen 0)
    const parentIdsInOrder = parents.map((p) => p.personId);
    let rowEntries: PositionedRowEntry[];

    if (generation === 0) {
      // Gen 0: root's siblings + root + root's spouses (placing spouses directly adjacent to root!)
      const siblingsOnly = [...rootSibs].sort(compareByBirthDateAsc);
      const siblingEntries: PositionedRowEntry[] = siblingsOnly.map((s) => ({
        person: s,
        isPrimary: false,
        isSpouse: false,
        coupleKey: `${s.fatherId || ''}|${s.motherId || ''}`,
      }));

      // Place root with spouses adjacent: if >= 2 spouses, put first spouse on left of root and rest on right
      const clusterEntries: PositionedRowEntry[] = [];
      if (rootSpouses.length >= 2) {
        clusterEntries.push({
          person: rootSpouses[0],
          isPrimary: false,
          isSpouse: true,
          coupleKey: 'root-cluster',
        });
        clusterEntries.push({
          person,
          isPrimary: true,
          isSpouse: false,
          coupleKey: 'root-cluster',
        });
        for (let i = 1; i < rootSpouses.length; i++) {
          clusterEntries.push({
            person: rootSpouses[i],
            isPrimary: false,
            isSpouse: true,
            coupleKey: 'root-cluster',
          });
        }
      } else {
        clusterEntries.push({
          person,
          isPrimary: true,
          isSpouse: false,
          coupleKey: 'root-cluster',
        });
        for (const sp of rootSpouses) {
          clusterEntries.push({
            person: sp,
            isPrimary: false,
            isSpouse: true,
            coupleKey: 'root-cluster',
          });
        }
      }

      if (rootSpouses.length === 0) {
        // Preserve birth-date order among root and siblings when root has no spouses,
        // and include spouses of siblings right beside each sibling!
        const baseGen0 = orderSiblingsByParentSlots([person, ...rootSibs], parentIdsInOrder).map(
          (entry) => ({
            ...entry,
            isPrimary: entry.person.id === person.id,
          })
        );
        rowEntries = expandEntriesWithSpouses(baseGen0, data, new Set(), new Set([person.id]));
      } else {
        // Keep root + spouses together as a clean adjacent cluster, with siblings (+ their spouses) on the left
        const expandedSibs = expandEntriesWithSpouses(
          siblingEntries,
          data,
          new Set(clusterEntries.map((e) => e.person.id))
        );
        rowEntries = [...expandedSibs, ...clusterEntries];
      }
    } else if (options.includeSiblings) {
      const genCoreIds = coreIdsByGen.get(generation) || new Set<string>();
      let genPlacedSibs = placedSiblingsByGen.get(generation);
      if (!genPlacedSibs) {
        genPlacedSibs = new Set<string>();
        placedSiblingsByGen.set(generation, genPlacedSibs);
      }

      const embeddedSpouses = options.embeddedExtraSpouses || [];
      const embeddedIds = new Set(embeddedSpouses.map((s) => s.id));
      const extraSiblings = getSiblings(data, person).filter(
        (s) => !genCoreIds.has(s.id) && !genPlacedSibs.has(s.id) && !embeddedIds.has(s.id)
      );
      for (const s of extraSiblings) genPlacedSibs.add(s.id);

      const excludeFromSpouseExpansion = new Set<string>([
        person.id,
        ...embeddedIds,
        ...genCoreIds,
        ...genPlacedSibs,
      ]);

      if (options.pinEdge) {
        // Keep other siblings in chronological order, and pin this person
        // (with any parentless extra spouses right beside them) at the closest inner edge!
        const otherSibs = orderSiblingsByParentSlots(extraSiblings, parentIdsInOrder);
        const expandedOtherSibs = expandEntriesWithSpouses(
          otherSibs,
          data,
          excludeFromSpouseExpansion
        );
        for (const e of expandedOtherSibs) {
          if (e.isSpouse) genPlacedSibs.add(e.person.id);
        }

        const primaryEntry: PositionedRowEntry = {
          person,
          isPrimary: true,
          isSpouse: false,
          isPinnedAnchor: true,
          coupleKey: `${person.fatherId || ''}|${person.motherId || ''}`,
        };

        const embeddedEntries: PositionedRowEntry[] = embeddedSpouses.map((sp) => ({
          person: sp,
          isPrimary: false,
          isSpouse: true,
          spouseOfId: person.id,
          isPinnedAnchor: true,
          coupleKey: `${person.fatherId || ''}|${person.motherId || ''}`,
        }));

        if (options.pinEdge === 'right') {
          if (options.embeddedSpousesSide === 'right') {
            // Father without mother: [siblings...] [father] [extraSpouses...]
            rowEntries = [...expandedOtherSibs, primaryEntry, ...embeddedEntries];
          } else {
            // Father with mother: [siblings...] [extraSpouses...] [father]
            rowEntries = [...expandedOtherSibs, ...[...embeddedEntries].reverse(), primaryEntry];
          }
        } else {
          // Mother (right branch): [mother] [extraSpouses...] [...siblings]
          rowEntries = [primaryEntry, ...embeddedEntries, ...expandedOtherSibs];
        }
      } else {
        const allSibs = [person, ...extraSiblings];
        const baseSibs = orderSiblingsByParentSlots(allSibs, parentIdsInOrder).map((entry) => ({
          ...entry,
          isPrimary: entry.person.id === person.id,
        }));
        // Include spouses of non-primary siblings right beside them (without expanding their families)
        rowEntries = expandEntriesWithSpouses(
          baseSibs,
          data,
          excludeFromSpouseExpansion,
          new Set([person.id])
        );
        for (const e of rowEntries) {
          if (e.isSpouse) genPlacedSibs.add(e.person.id);
        }
      }
    } else {
      rowEntries = [
        {
          person,
          isPrimary: true,
          isSpouse: Boolean(options.isSpouseNode),
          coupleKey: `${person.fatherId || ''}|${person.motherId || ''}`,
        },
      ];
    }

    const steppedCoupleWidth = 0;

    for (const entry of rowEntries) {
      personOccurrences.set(entry.person.id, (personOccurrences.get(entry.person.id) || 0) + 1);
    }

    const rowLayout = layoutRowEntries(
      rowEntries,
      cardWidth,
      hGap,
      groupGap,
      coupleGap,
      staggerYOffset
    );
    const groupWidth = rowLayout.width;

    // If a sibling is explicitly marked as primary child, reserve balanced width around it
    // so it can sit centered directly beneath its parents without colliding with adjacent branches.
    let alignedGroupWidth = groupWidth;
    const primaryChildIdx = rowEntries.findIndex(
      (e) => !e.isSpouse && Boolean(e.person.isPrimaryChild)
    );
    if (primaryChildIdx >= 0 && rowEntries.length > 1) {
      const anchorCenter = rowLayout.relXs[primaryChildIdx] + cardWidth / 2;
      const leftSpan = anchorCenter;
      const rightSpan = groupWidth - anchorCenter;
      alignedGroupWidth = Math.max(groupWidth, 2 * Math.max(leftSpan, rightSpan));
    }

    const parentsWithUpper = parents.filter((p) => p.parents.length > 0);
    const nonEmptyParentRows = parents.filter((p) => p.groupWidth > 0);
    const parentsCoupleRowWidth =
      nonEmptyParentRows.length > 0
        ? nonEmptyParentRows.reduce((sum, p) => sum + p.groupWidth, 0) +
          Math.max(0, nonEmptyParentRows.length - 1) * coupleGap
        : 0;

    let parentsWidth = 0;
    if (parents.length > 0) {
      if (parentsWithUpper.length <= 1) {
        const upperW = parentsWithUpper.length === 1 ? parentsWithUpper[0].subtreeWidth : 0;
        let alignedCoupleRowW = Math.max(parentsCoupleRowWidth, steppedCoupleWidth);
        if (parentsWithUpper.length === 1 && !parentsWithUpper[0].steppedPrimary) {
          const activeParent = parentsWithUpper[0];
          const primaryChildIdxInUpper = activeParent.rowEntries.findIndex(
            (e) => !e.isSpouse && Boolean(e.person.isPrimaryChild)
          );
          if (primaryChildIdxInUpper >= 0) {
            let offsetBeforeActive = 0;
            for (const p of parents) {
              if (p === activeParent) break;
              if (p.groupWidth > 0) offsetBeforeActive += p.groupWidth + coupleGap;
            }
            const anchorCenter =
              offsetBeforeActive + activeParent.rowRelXs[primaryChildIdxInUpper] + cardWidth / 2;
            alignedCoupleRowW = Math.max(
              alignedCoupleRowW,
              2 * Math.max(anchorCenter, parentsCoupleRowWidth - anchorCenter)
            );
          }
        }
        parentsWidth = Math.max(alignedCoupleRowW, upperW);
      } else {
        const activeParentSubtrees = parents.filter((p) => p.subtreeWidth > 0);
        const combinedSubtrees =
          activeParentSubtrees.reduce((sum, p) => sum + p.subtreeWidth, 0) +
          Math.max(0, activeParentSubtrees.length - 1) * groupGap;
        parentsWidth = Math.max(combinedSubtrees, steppedCoupleWidth);
      }
    }

    let childrenWidth = 0;
    if (generation === 0 && rootChildrenRaw.length > 0) {
      const gen0Order = rowEntries.map((e) => e.person.id);
      const orderedChildren = expandEntriesWithSpouses(
        orderSiblingsByParentSlots(rootChildrenRaw, gen0Order),
        data,
        new Set(gen0Order)
      );
      childrenWidth = layoutRowEntries(
        orderedChildren,
        cardWidth,
        hGap,
        groupGap,
        coupleGap,
        staggerYOffset
      ).width;
    }

    const subtreeWidth = Math.max(alignedGroupWidth, parentsWidth, childrenWidth);

    return {
      nodeKey: pathKey,
      personId: person.id,
      person,
      generation,
      branch,
      parents,
      parentCouples,
      rowEntries,
      rowRelXs: rowLayout.relXs,
      rowRelYs: rowLayout.relYs,
      isStaggered: rowLayout.isStaggered,
      hasParents,
      hasProposedParent,
      isCollapsed,
      isSpouseNode: Boolean(options.isSpouseNode),
      steppedPrimary: false,
      steppedX: 0,
      subtreeWidth,
      groupWidth,
      groupLeftX: 0,
      xCenter: 0,
    };
  }

  const rootInternal = buildSubtree(rootPerson, 0, 'root', 'root', new Set(), {
    includeSiblings: true,
  });

  function updatePrimaryCenter(node: InternalTreeNode) {
    if (node.steppedPrimary) {
      node.xCenter = node.steppedX + cardWidth / 2;
      return;
    }
    const primaryIdx = Math.max(
      0,
      node.rowEntries.findIndex((e) => e.isPrimary)
    );
    node.xCenter = node.groupLeftX + (node.rowRelXs[primaryIdx] ?? 0) + cardWidth / 2;
  }

  function collectSubtreeContours(
    node: InternalTreeNode,
    leftMap: Map<number, number>,
    rightMap: Map<number, number>
  ) {
    if (node.groupWidth > 0) {
      const l = node.groupLeftX;
      const r = node.groupLeftX + node.groupWidth;
      const prevL = leftMap.get(node.generation);
      const prevR = rightMap.get(node.generation);
      if (prevL === undefined || l < prevL) leftMap.set(node.generation, l);
      if (prevR === undefined || r > prevR) rightMap.set(node.generation, r);
    }
    for (const p of node.parents) {
      collectSubtreeContours(p, leftMap, rightMap);
    }
  }

  function positionSteppedParents(parents: InternalTreeNode[], centerX: number): number {
    const totalW = parents.length * cardWidth + Math.max(0, parents.length - 1) * coupleGap;
    let cursor = centerX - totalW / 2;
    for (const p of parents) {
      p.steppedX = cursor;
      p.xCenter = cursor + cardWidth / 2;
      cursor += cardWidth + coupleGap;
    }
    const primaryParents = parents.filter((p) => !p.isSpouseNode);
    if (primaryParents.length === 2) {
      return (primaryParents[0].xCenter + primaryParents[1].xCenter) / 2;
    }
    if (primaryParents.length === 1) {
      return primaryParents[0].xCenter;
    }
    return centerX;
  }

  function assignParentsOnly(node: InternalTreeNode, slotLeft: number, slotWidth: number): number {
    if (node.parents.length === 0) {
      return slotLeft + slotWidth / 2;
    }

    const parentsWithUpper = node.parents.filter((p) => p.parents.length > 0);

    const hasSteppedParents = node.parents.some((p) => p.steppedPrimary);

    // CASE 1: At most one parent has ancestors above -> keep the married couple tightly centered
    // vertically right below the upper ancestors (eliminates diagonal staircase!).
    if (parentsWithUpper.length <= 1) {
      const nonEmptyParents = node.parents.filter((p) => p.groupWidth > 0);
      const coupleRowW =
        nonEmptyParents.reduce((sum, p) => sum + p.groupWidth, 0) +
        Math.max(0, nonEmptyParents.length - 1) * (hasSteppedParents ? hGap : coupleGap);

      let upperCenterX = slotLeft + slotWidth / 2;
      let anchorOffsetInCoupleRow = coupleRowW / 2;

      if (parentsWithUpper.length === 1) {
        const activeParent = parentsWithUpper[0];
        const upperW = activeParent.subtreeWidth;
        const upperLeft = slotLeft + (slotWidth - upperW) / 2;
        upperCenterX = assignParentsOnly(activeParent, upperLeft, upperW);

        if (!hasSteppedParents) {
          const primaryChildIdx = activeParent.rowEntries.findIndex(
            (e) => !e.isSpouse && Boolean(e.person.isPrimaryChild)
          );
          if (primaryChildIdx >= 0) {
            let offsetBeforeActive = 0;
            for (const p of nonEmptyParents) {
              if (p === activeParent) break;
              offsetBeforeActive += p.groupWidth + coupleGap;
            }
            anchorOffsetInCoupleRow =
              offsetBeforeActive + activeParent.rowRelXs[primaryChildIdx] + cardWidth / 2;
          }
        }
      }

      const minRowLeft = slotLeft;
      const maxRowLeft = slotLeft + slotWidth - coupleRowW;
      const desiredRowLeft = upperCenterX - anchorOffsetInCoupleRow;
      let rowLeft = Math.max(minRowLeft, Math.min(maxRowLeft, desiredRowLeft));

      if (parentsWithUpper.length === 1 && !hasSteppedParents) {
        const actualAnchorX = rowLeft + anchorOffsetInCoupleRow;
        const delta = actualAnchorX - upperCenterX;
        if (Math.abs(delta) > 0.5) {
          for (const gp of parentsWithUpper[0].parents) {
            shiftSubtreeX(gp, delta);
          }
        }
      }

      const rowGap = hasSteppedParents ? hGap : coupleGap;
      for (const p of node.parents) {
        if (p.groupWidth > 0) {
          p.groupLeftX = rowLeft;
          rowLeft += p.groupWidth + rowGap;
        } else {
          p.groupLeftX = rowLeft;
        }
        updatePrimaryCenter(p);
      }

      if (hasSteppedParents) {
        return positionSteppedParents(node.parents, upperCenterX);
      }

      const primaryParents = node.parents.filter((p) => !p.isSpouseNode);
      if (primaryParents.length === 2) {
        return (primaryParents[0].xCenter + primaryParents[1].xCenter) / 2;
      }
      if (primaryParents.length === 1) {
        return primaryParents[0].xCenter;
      }
      return slotLeft + slotWidth / 2;
    }

    // CASE 2: Both parents have ancestors above -> lay out separate upper slots and pull
    // the married couple tightly together at the seam between their slots.
    const activeParentSubtrees = node.parents.filter((p) => p.subtreeWidth > 0);
    const combinedParentsW =
      activeParentSubtrees.reduce((sum, p) => sum + p.subtreeWidth, 0) +
      Math.max(0, activeParentSubtrees.length - 1) * groupGap;
    let cursor = slotLeft + (slotWidth - combinedParentsW) / 2;
    const slots: Array<{ node: InternalTreeNode; left: number; right: number }> = [];

    for (const p of node.parents) {
      if (p.subtreeWidth === 0) {
        p.groupLeftX = cursor;
        slots.push({ node: p, left: cursor, right: cursor });
        continue;
      }
      const pSlotLeft = cursor;
      const pSlotRight = cursor + p.subtreeWidth;
      assignX(p, pSlotLeft);
      slots.push({ node: p, left: pSlotLeft, right: pSlotRight });
      cursor = pSlotRight + groupGap;
    }

    const primaryParentIndices = slots
      .map((s, idx) => (!s.node.isSpouseNode ? idx : -1))
      .filter((idx) => idx >= 0);

    if (primaryParentIndices.length === 2) {
      const fIdx = primaryParentIndices[0];
      const mIdx = primaryParentIndices[1];
      const fSlot = slots[fIdx];
      const mSlot = slots[mIdx];

      const fLeftC = new Map<number, number>();
      const fRightC = new Map<number, number>();
      const mLeftC = new Map<number, number>();
      const mRightC = new Map<number, number>();
      collectSubtreeContours(fSlot.node, fLeftC, fRightC);
      collectSubtreeContours(mSlot.node, mLeftC, mRightC);

      let maxShiftRight = Number.POSITIVE_INFINITY;
      for (const [g, fRight] of fRightC) {
        const mLeft = mLeftC.get(g);
        if (mLeft !== undefined) {
          const minGap = g === fSlot.node.generation && !hasSteppedParents ? coupleGap : groupGap;
          maxShiftRight = Math.min(maxShiftRight, mLeft - minGap - fRight);
        }
      }

      if (Number.isFinite(maxShiftRight) && maxShiftRight > 0) {
        const desiredFatherShift =
          mSlot.node.groupLeftX -
          (hasSteppedParents ? hGap : coupleGap) -
          (fSlot.node.groupLeftX + fSlot.node.groupWidth);
        const shiftAmt = Math.max(0, Math.min(desiredFatherShift, maxShiftRight));
        if (shiftAmt > 0) {
          for (let i = 0; i <= fIdx; i++) {
            shiftSubtreeX(slots[i].node, shiftAmt);
          }
        }
      }

      if (hasSteppedParents) {
        // Place the stepped couple tightly together centered cleanly between the two upper sibling branches
        const fRightEdge =
          fSlot.node.groupWidth > 0
            ? fSlot.node.groupLeftX + fSlot.node.groupWidth
            : fSlot.node.xCenter;
        const mLeftEdge =
          mSlot.node.groupWidth > 0 ? mSlot.node.groupLeftX : mSlot.node.xCenter;
        const seamCenter = (fRightEdge + mLeftEdge) / 2;
        return positionSteppedParents(node.parents, seamCenter);
      }

      // Now ensure father and mother sit tightly together at coupleGap:
      // Prefer keeping whichever side has a marked primaryChild (or deeper/wider upper tree) anchored under its parents!
      const fHasPrimary = fSlot.node.rowEntries.some((e) => !e.isSpouse && e.person.isPrimaryChild);
      const mHasPrimary = mSlot.node.rowEntries.some((e) => !e.isSpouse && e.person.isPrimaryChild);

      const currentGap =
        mSlot.node.groupLeftX - (fSlot.node.groupLeftX + fSlot.node.groupWidth);

      if (currentGap > coupleGap) {
        if (mHasPrimary && !fHasPrimary) {
          // Keep mother anchored directly beneath her parents; slide father snug to mother's left
          fSlot.node.groupLeftX = mSlot.node.groupLeftX - coupleGap - fSlot.node.groupWidth;
          updatePrimaryCenter(fSlot.node);
        } else if (fHasPrimary && !mHasPrimary) {
          // Keep father anchored directly beneath his parents; slide mother snug to father's right
          mSlot.node.groupLeftX = fSlot.node.groupLeftX + fSlot.node.groupWidth + coupleGap;
          updatePrimaryCenter(mSlot.node);
        } else {
          // Meet smoothly at the midpoint between their natural positions
          const mid =
            (fSlot.node.groupLeftX + fSlot.node.groupWidth + mSlot.node.groupLeftX) / 2;
          fSlot.node.groupLeftX = mid - coupleGap / 2 - fSlot.node.groupWidth;
          updatePrimaryCenter(fSlot.node);
          mSlot.node.groupLeftX = mid + coupleGap / 2;
          updatePrimaryCenter(mSlot.node);
        }
      }

      for (let i = fIdx - 1; i >= 0; i--) {
        const rightNeighbor = slots[i + 1].node;
        slots[i].node.groupLeftX = rightNeighbor.groupLeftX - coupleGap - slots[i].node.groupWidth;
        updatePrimaryCenter(slots[i].node);
      }

      for (let i = mIdx + 1; i < slots.length; i++) {
        const leftNeighbor = slots[i - 1].node;
        slots[i].node.groupLeftX = leftNeighbor.groupLeftX + leftNeighbor.groupWidth + coupleGap;
        updatePrimaryCenter(slots[i].node);
      }

      return (fSlot.node.xCenter + mSlot.node.xCenter) / 2;
    }

    if (primaryParentIndices.length === 1) {
      const pIdx = primaryParentIndices[0];
      for (let i = pIdx - 1; i >= 0; i--) {
        const rightNeighbor = slots[i + 1].node;
        slots[i].node.groupLeftX = rightNeighbor.groupLeftX - coupleGap - slots[i].node.groupWidth;
        updatePrimaryCenter(slots[i].node);
      }
      for (let i = pIdx + 1; i < slots.length; i++) {
        const leftNeighbor = slots[i - 1].node;
        slots[i].node.groupLeftX = leftNeighbor.groupLeftX + leftNeighbor.groupWidth + coupleGap;
        updatePrimaryCenter(slots[i].node);
      }
      return slots[pIdx].node.xCenter;
    }
    return slotLeft + slotWidth / 2;
  }

  function shiftSubtreeX(node: InternalTreeNode, dx: number) {
    if (dx === 0) return;
    node.groupLeftX += dx;
    node.steppedX += dx;
    node.xCenter += dx;
    for (const p of node.parents) {
      shiftSubtreeX(p, dx);
    }
  }

  function assignX(node: InternalTreeNode, leftX: number) {
    let desiredCenterX = assignParentsOnly(node, leftX, node.subtreeWidth);

    const minLeft = leftX;
    const maxLeft = leftX + node.subtreeWidth - node.groupWidth;

    // If a child in this sibling row is marked as primary, center THAT child under desiredCenterX
    const primaryChildIdx = node.rowEntries.findIndex(
      (e) => !e.isSpouse && Boolean(e.person.isPrimaryChild)
    );
    let targetGroupLeft = desiredCenterX - node.groupWidth / 2;
    if (primaryChildIdx >= 0) {
      const anchorOffset = (node.rowRelXs[primaryChildIdx] ?? 0) + cardWidth / 2;
      targetGroupLeft = desiredCenterX - anchorOffset;

      // If parents are too close to the left edge for the primary child's left siblings to fit,
      // shift the parents' subtrees right so the primary child aligns EXACTLY under its parents' midpoint!
      if (targetGroupLeft < minLeft && node.parents.length > 0) {
        const deficit = minLeft - targetGroupLeft;
        for (const p of node.parents) {
          shiftSubtreeX(p, deficit);
        }
        desiredCenterX += deficit;
        targetGroupLeft = minLeft;
      }
    }

    node.groupLeftX = Math.max(minLeft, Math.min(maxLeft, targetGroupLeft));
    updatePrimaryCenter(node);
  }

  const startX = canvasPadding + labelGutter;
  assignX(rootInternal, startX);

  const minGen = rootChildrenRaw.length > 0 ? -1 : 0;

  // Detect which generations contain a stepped couple sub-tier or staggered >4 siblings
  const steppedGens = new Set<number>();
  const staggeredGens = new Set<number>();
  function collectBandGens(n: InternalTreeNode) {
    if (n.steppedPrimary) steppedGens.add(n.generation);
    if (n.isStaggered) staggeredGens.add(n.generation);
    for (const p of n.parents) collectBandGens(p);
  }
  collectBandGens(rootInternal);
  if (rootChildrenRaw.length > 4) {
    staggeredGens.add(-1);
  }

  const stepGap = Math.round(vGap * 0.55);
  const rowYByGen = new Map<number, number>();
  const rowStepYByGen = new Map<number, number>();
  const rowHeightByGen = new Map<number, number>();
  let yCursor = canvasPadding;
  for (let g = maxGen; g >= minGen; g--) {
    rowYByGen.set(g, yCursor);
    const hasStep = steppedGens.has(g);
    const hasStagger = staggeredGens.has(g);
    if (hasStep || hasStagger) {
      const bandH = Math.max(
        hasStep ? cardHeight * 2 + stepGap : cardHeight,
        hasStagger ? cardHeight + staggerYOffset : cardHeight
      );
      if (hasStep) {
        rowStepYByGen.set(g, yCursor + cardHeight + stepGap);
      }
      rowHeightByGen.set(g, bandH);
      yCursor += bandH + vGap;
    } else {
      rowHeightByGen.set(g, cardHeight);
      yCursor += cardHeight + vGap;
    }
  }
  const getRowY = (gen: number) => rowYByGen.get(gen) ?? canvasPadding;
  const getStepY = (gen: number) => rowStepYByGen.get(gen) ?? getRowY(gen);

  const nodes: LayoutNode[] = [];
  const edges: LayoutEdge[] = [];
  const spouseEdges: SpouseEdge[] = [];

  function buildSpouseEdgeBetween(
    nodeA: LayoutNode,
    nodeB: LayoutNode,
    rowNodes: LayoutNode[],
    branch: Exclude<TreeBranch, 'unlinked'>,
    bracketOffsetIndex: number
  ): SpouseEdge {
    const leftNode = nodeA.x <= nodeB.x ? nodeA : nodeB;
    const rightNode = nodeA.x <= nodeB.x ? nodeB : nodeA;

    const hasNodeBetween = rowNodes.some(
      (n) =>
        n.nodeKey !== leftNode.nodeKey &&
        n.nodeKey !== rightNode.nodeKey &&
        Math.abs(n.y - leftNode.y) < 1 &&
        n.x >= leftNode.x + leftNode.width - 2 &&
        n.x + n.width <= rightNode.x + 2
    );

    const linkProposed = Boolean(
      leftNode.person.proposedSpouseIds?.includes(rightNode.personId) ||
        rightNode.person.proposedSpouseIds?.includes(leftNode.personId)
    );
    const proposed =
      linkProposed ||
      leftNode.person.status === 'proposed' ||
      rightNode.person.status === 'proposed';
    const id = `spouse:${leftNode.nodeKey}<->${rightNode.nodeKey}`;

    if (!hasNodeBetween) {
      const leftX = leftNode.x + leftNode.width;
      const rightX = rightNode.x;
      const y = leftNode.y + leftNode.height / 2;
      return {
        id,
        personAKey: leftNode.nodeKey,
        personBKey: rightNode.nodeKey,
        personAId: leftNode.personId,
        personBId: rightNode.personId,
        leftX,
        rightX,
        y,
        unionX: (leftX + rightX) / 2,
        unionY: y,
        cardBottomY: leftNode.y + leftNode.height,
        style: 'direct',
        linkProposed,
        proposed,
        branch,
      };
    }

    const leftX = leftNode.x + leftNode.width / 2;
    const rightX = rightNode.x + rightNode.width / 2;
    const cardBottomY = leftNode.y + leftNode.height;
    const y = cardBottomY + 16 + bracketOffsetIndex * 10;

    return {
      id,
      personAKey: leftNode.nodeKey,
      personBKey: rightNode.nodeKey,
      personAId: leftNode.personId,
      personBId: rightNode.personId,
      leftX,
      rightX,
      y,
      unionX: (leftX + rightX) / 2,
      unionY: y,
      cardBottomY,
      style: 'bracket',
      linkProposed,
      proposed,
      branch,
    };
  }

  function flatten(node: InternalTreeNode): { primary: LayoutNode; rowNodes: LayoutNode[] } {
    const y = getRowY(node.generation);
    const parentFlattened = node.parents.map((p) => flatten(p));
    const parentPrimaryLayouts = parentFlattened.map((f) => f.primary);
    const allParentRowNodes = parentFlattened.flatMap((f) => f.rowNodes);

    // Build SpouseEdges between parent couples in this node's parent row
    // Include embedded extra spouses (from Matrimonio principal) so their children connect cleanly too
    const parentByPersonId = new Map<string, LayoutNode>();
    for (const pl of allParentRowNodes) {
      if (pl.isSpouseNode) parentByPersonId.set(pl.personId, pl);
    }
    for (const pl of parentPrimaryLayouts) {
      parentByPersonId.set(pl.personId, pl);
    }

    const coupleEdgeByPair = new Map<string, SpouseEdge>();
    let bracketCount = 0;
    for (const [idA, idB] of node.parentCouples) {
      const nodeA = parentByPersonId.get(idA);
      const nodeB = parentByPersonId.get(idB);
      if (!nodeA || !nodeB) continue;
      const pairKey = couplePairKey(idA, idB);
      if (coupleEdgeByPair.has(pairKey)) continue;
      const existingSe = spouseEdges.find(
        (se) => couplePairKey(se.personAId, se.personBId) === pairKey
      );
      if (existingSe) {
        coupleEdgeByPair.set(pairKey, existingSe);
        continue;
      }
      const edgeBranch =
        nodeA.branch === 'paternal' || nodeB.branch === 'paternal'
          ? 'paternal'
          : nodeA.branch === 'maternal' || nodeB.branch === 'maternal'
            ? 'maternal'
            : 'root';
      const se = buildSpouseEdgeBetween(nodeA, nodeB, allParentRowNodes, edgeBranch, bracketCount);
      if (se.style === 'bracket') bracketCount += 1;
      spouseEdges.push(se);
      coupleEdgeByPair.set(pairKey, se);
    }

    let primaryLayout!: LayoutNode;
    const thisRowNodes: LayoutNode[] = [];

    const connectToParents = (
      layoutNode: LayoutNode,
      personObj: Person,
      nodeKeyStr: string
    ) => {
      if (parentPrimaryLayouts.length === 0) return;
      const matchedFather = personObj.fatherId ? parentByPersonId.get(personObj.fatherId) : undefined;
      const matchedMother = personObj.motherId ? parentByPersonId.get(personObj.motherId) : undefined;
      // Always route the horizontal sibling bar cleanly above tier 0 (y), even for tier-1 staggered siblings
      const bendY = y - vGap * 0.48;

      if (matchedFather && matchedMother) {
        const pairKey = couplePairKey(matchedFather.personId, matchedMother.personId);
        const unionEdge = coupleEdgeByPair.get(pairKey);
        const bothLinkProposed = Boolean(personObj.fatherLinkProposed || personObj.motherLinkProposed);
        if (unionEdge) {
          edges.push({
            id: `${nodeKeyStr}->${unionEdge.id}`,
            fromNodeKey: nodeKeyStr,
            toNodeKey: unionEdge.id,
            childPersonId: personObj.id,
            linkType: 'both',
            linkProposed: bothLinkProposed,
            fromX: layoutNode.x + layoutNode.width / 2,
            fromY: layoutNode.y,
            toX: unionEdge.unionX,
            toY: unionEdge.unionY,
            bendY,
            proposed:
              bothLinkProposed ||
              personObj.status === 'proposed' ||
              matchedFather.person.status === 'proposed' ||
              matchedMother.person.status === 'proposed',
            branch: unionEdge.branch,
          });
        } else {
          for (const [pl, role] of [
            [matchedFather, 'father'] as const,
            [matchedMother, 'mother'] as const,
          ]) {
            const lp =
              role === 'father'
                ? Boolean(personObj.fatherLinkProposed)
                : Boolean(personObj.motherLinkProposed);
            edges.push({
              id: `${nodeKeyStr}->${pl.nodeKey}`,
              fromNodeKey: nodeKeyStr,
              toNodeKey: pl.nodeKey,
              childPersonId: personObj.id,
              linkType: role,
              linkProposed: lp,
              fromX: layoutNode.x + layoutNode.width / 2,
              fromY: layoutNode.y,
              toX: pl.x + pl.width / 2,
              toY: pl.y + pl.height,
              bendY,
              proposed: lp || pl.person.status === 'proposed' || personObj.status === 'proposed',
              branch: pl.branch === 'unlinked' ? 'root' : pl.branch,
            });
          }
        }
      } else {
        const singleParent = matchedFather || matchedMother;
        if (singleParent) {
          const role: 'father' | 'mother' = matchedFather ? 'father' : 'mother';
          const lp =
            role === 'father'
              ? Boolean(personObj.fatherLinkProposed)
              : Boolean(personObj.motherLinkProposed);
          edges.push({
            id: `${nodeKeyStr}->${singleParent.nodeKey}`,
            fromNodeKey: nodeKeyStr,
            toNodeKey: singleParent.nodeKey,
            childPersonId: personObj.id,
            linkType: role,
            linkProposed: lp,
            fromX: layoutNode.x + layoutNode.width / 2,
            fromY: layoutNode.y,
            toX: singleParent.x + singleParent.width / 2,
            toY: singleParent.y + singleParent.height,
            bendY,
            proposed:
              lp || singleParent.person.status === 'proposed' || personObj.status === 'proposed',
            branch: singleParent.branch === 'unlinked' ? 'root' : singleParent.branch,
          });
        }
      }
    };

    const rowNodeByPersonId = new Map<string, LayoutNode>();

    node.rowEntries.forEach((entry, idx) => {
      const sib = entry.person;
      const isPrimary = entry.isPrimary;
      const sibKey = isPrimary
        ? node.nodeKey
        : entry.isSpouse
          ? `${node.nodeKey}.SP.${sib.id}`
          : `${node.nodeKey}.S.${sib.id}`;
      const x = node.groupLeftX + (node.rowRelXs[idx] ?? 0);
      const entryY = y + (node.rowRelYs[idx] ?? 0);

      const sibFather = sib.fatherId ? data.people[sib.fatherId] : undefined;
      const sibMother = sib.motherId ? data.people[sib.motherId] : undefined;

      const layoutNode: LayoutNode = {
        nodeKey: sibKey,
        personId: sib.id,
        person: sib,
        generation: node.generation,
        branch: node.branch,
        x,
        y: entryY,
        width: cardWidth,
        height: cardHeight,
        hasParents: isPrimary ? node.hasParents : Boolean(sibFather || sibMother),
        hasProposedParent: isPrimary
          ? node.hasProposedParent
          : Boolean(
              (sibFather && sibFather.status === 'proposed') ||
                (sibMother && sibMother.status === 'proposed')
            ),
        isCollapsed: isPrimary ? node.isCollapsed : false,
        isCommonAncestor: (personOccurrences.get(sib.id) || 0) > 1,
        isRootPerson: node.generation === 0 && isPrimary,
        isSpouseNode: entry.isSpouse || (isPrimary && node.isSpouseNode),
      };

      nodes.push(layoutNode);
      thisRowNodes.push(layoutNode);
      rowNodeByPersonId.set(sib.id, layoutNode);
      if (isPrimary) {
        primaryLayout = layoutNode;
      }

      if (!entry.isSpouse) {
        connectToParents(layoutNode, sib, sibKey);
      }
    });

    // Build SpouseEdges between siblings and their adjacent spouses in this row
    const addedRowSpousePairs = new Set<string>();
    for (const entry of node.rowEntries) {
      if (!entry.spouseOfId) continue;
      const spNode = rowNodeByPersonId.get(entry.person.id);
      const partnerNode = rowNodeByPersonId.get(entry.spouseOfId);
      if (!spNode || !partnerNode) continue;
      const pk = couplePairKey(spNode.personId, partnerNode.personId);
      if (addedRowSpousePairs.has(pk)) continue;
      addedRowSpousePairs.add(pk);
      spouseEdges.push(buildSpouseEdgeBetween(partnerNode, spNode, thisRowNodes, node.branch, 0));
    }

    // If this primary person sits on the dedicated couple sub-tier below its siblings, render it there!
    if (node.steppedPrimary) {
      const stepY = getStepY(node.generation);
      const steppedNode: LayoutNode = {
        nodeKey: node.nodeKey,
        personId: node.personId,
        person: node.person,
        generation: node.generation,
        branch: node.branch,
        x: node.steppedX,
        y: stepY,
        width: cardWidth,
        height: cardHeight,
        hasParents: node.hasParents,
        hasProposedParent: node.hasProposedParent,
        isCollapsed: node.isCollapsed,
        isCommonAncestor: (personOccurrences.get(node.personId) || 0) > 1,
        isRootPerson: node.generation === 0,
        isSpouseNode: node.isSpouseNode,
      };
      nodes.push(steppedNode);
      thisRowNodes.push(steppedNode);
      primaryLayout = steppedNode;

      if (!node.isSpouseNode) {
        connectToParents(steppedNode, node.person, node.nodeKey);
      }
    }

    return { primary: primaryLayout, rowNodes: thisRowNodes };
  }

  const rootFlat = flatten(rootInternal);
  const rootNode = rootFlat.primary;
  const gen0Nodes = rootFlat.rowNodes;

  // Build SpouseEdges on Gen 0 between rootPerson and each of rootPerson's spouses
  const gen0NodesByPersonId = new Map<string, LayoutNode>(
    gen0Nodes.map((n) => [n.personId, n])
  );
  const gen0CoupleEdgeByPair = new Map<string, SpouseEdge>();
  let gen0BracketCount = 0;

  if (rootNode) {
    for (const sp of rootSpouses) {
      const spNode = gen0NodesByPersonId.get(sp.id);
      if (!spNode) continue;
      const se = buildSpouseEdgeBetween(rootNode, spNode, gen0Nodes, 'root', gen0BracketCount);
      if (se.style === 'bracket') gen0BracketCount += 1;
      spouseEdges.push(se);
      gen0CoupleEdgeByPair.set(couplePairKey(rootNode.personId, spNode.personId), se);
    }
  }

  // Place direct children of Gen 0 in row -1 (below Gen 0), grouped by parent couple + with their spouses!
  if (rootChildrenRaw.length > 0 && rootNode) {
    const childY = getRowY(-1);
    const gen0IdsInOrder = gen0Nodes.map((n) => n.personId);
    const orderedChildren = expandEntriesWithSpouses(
      orderSiblingsByParentSlots(rootChildrenRaw, gen0IdsInOrder),
      data,
      new Set(gen0IdsInOrder)
    );
    const childrenLayout = layoutRowEntries(
      orderedChildren,
      cardWidth,
      hGap,
      groupGap,
      coupleGap,
      staggerYOffset
    );
    const childrenTotalW = childrenLayout.width;

    // Center children under the root + spouses cluster (or rootNode)
    const clusterNodes = gen0Nodes.filter(
      (n) => n.personId === rootNode.personId || rootSpouses.some((s) => s.id === n.personId)
    );
    const clusterMinX = Math.min(...clusterNodes.map((n) => n.x));
    const clusterMaxX = Math.max(...clusterNodes.map((n) => n.x + n.width));
    const clusterCenterX = (clusterMinX + clusterMaxX) / 2;

    const desiredStartX = (() => {
      const primaryChildIdx = orderedChildren.findIndex((e) => Boolean(e.person.isPrimaryChild));
      if (primaryChildIdx < 0) {
        return clusterCenterX - childrenTotalW / 2;
      }
      const primaryChild = orderedChildren[primaryChildIdx].person;
      const pNodes: LayoutNode[] = [];
      if (primaryChild.fatherId && gen0NodesByPersonId.has(primaryChild.fatherId)) {
        pNodes.push(gen0NodesByPersonId.get(primaryChild.fatherId)!);
      }
      if (primaryChild.motherId && gen0NodesByPersonId.has(primaryChild.motherId)) {
        pNodes.push(gen0NodesByPersonId.get(primaryChild.motherId)!);
      }
      const parentsMidX =
        pNodes.length > 0
          ? pNodes.reduce((sum, p) => sum + p.x + p.width / 2, 0) / pNodes.length
          : clusterCenterX;
      const anchorOffset = (childrenLayout.relXs[primaryChildIdx] ?? 0) + cardWidth / 2;
      return parentsMidX - anchorOffset;
    })();
    const childStartX = Math.max(startX, desiredStartX);

    const childNodesByPersonId = new Map<string, LayoutNode>();
    const genMinus1Nodes: LayoutNode[] = [];

    orderedChildren.forEach((entry, idx) => {
      const child = entry.person;
      const childKey = entry.isSpouse ? `root.C.SP.${child.id}` : `root.C.${child.id}`;
      const cx = childStartX + (childrenLayout.relXs[idx] ?? 0);
      const cy = childY + (childrenLayout.relYs[idx] ?? 0);
      const childNode: LayoutNode = {
        nodeKey: childKey,
        personId: child.id,
        person: child,
        generation: -1,
        branch: 'root',
        x: cx,
        y: cy,
        width: cardWidth,
        height: cardHeight,
        hasParents: Boolean(child.fatherId || child.motherId),
        hasProposedParent: false,
        isCollapsed: false,
        isCommonAncestor: false,
        isSpouseNode: entry.isSpouse,
      };
      nodes.push(childNode);
      genMinus1Nodes.push(childNode);
      childNodesByPersonId.set(child.id, childNode);

      if (entry.isSpouse) return;

      const matchedFather = child.fatherId ? gen0NodesByPersonId.get(child.fatherId) : undefined;
      const matchedMother = child.motherId ? gen0NodesByPersonId.get(child.motherId) : undefined;
      const bendY = childY - vGap * 0.48;

      if (matchedFather && matchedMother) {
        const pairKey = couplePairKey(matchedFather.personId, matchedMother.personId);
        const unionEdge = gen0CoupleEdgeByPair.get(pairKey);
        const bothLinkProposed = Boolean(child.fatherLinkProposed || child.motherLinkProposed);
        if (unionEdge) {
          edges.push({
            id: `${childKey}->${unionEdge.id}`,
            fromNodeKey: childKey,
            toNodeKey: unionEdge.id,
            childPersonId: child.id,
            linkType: 'both',
            linkProposed: bothLinkProposed,
            fromX: childNode.x + childNode.width / 2,
            fromY: childNode.y,
            toX: unionEdge.unionX,
            toY: unionEdge.unionY,
            bendY,
            proposed:
              bothLinkProposed ||
              child.status === 'proposed' ||
              matchedFather.person.status === 'proposed' ||
              matchedMother.person.status === 'proposed',
            branch: 'root',
          });
        } else {
          for (const [pNode, role] of [
            [matchedFather, 'father'] as const,
            [matchedMother, 'mother'] as const,
          ]) {
            const lp =
              role === 'father'
                ? Boolean(child.fatherLinkProposed)
                : Boolean(child.motherLinkProposed);
            edges.push({
              id: `${childKey}->${pNode.nodeKey}`,
              fromNodeKey: childKey,
              toNodeKey: pNode.nodeKey,
              childPersonId: child.id,
              linkType: role,
              linkProposed: lp,
              fromX: childNode.x + childNode.width / 2,
              fromY: childNode.y,
              toX: pNode.x + pNode.width / 2,
              toY: pNode.y + pNode.height,
              bendY,
              proposed: lp || child.status === 'proposed' || pNode.person.status === 'proposed',
              branch: 'root',
            });
          }
        }
      } else {
        const singleParent = matchedFather || matchedMother || rootNode;
        const role: 'father' | 'mother' = matchedFather
          ? 'father'
          : matchedMother
            ? 'mother'
            : rootNode.person.gender === 'female'
              ? 'mother'
              : 'father';
        const lp =
          role === 'father'
            ? Boolean(child.fatherLinkProposed)
            : Boolean(child.motherLinkProposed);
        edges.push({
          id: `${childKey}->${singleParent.nodeKey}`,
          fromNodeKey: childKey,
          toNodeKey: singleParent.nodeKey,
          childPersonId: child.id,
          linkType: role,
          linkProposed: lp,
          fromX: childNode.x + childNode.width / 2,
          fromY: childNode.y,
          toX: singleParent.x + singleParent.width / 2,
          toY: singleParent.y + singleParent.height,
          bendY,
          proposed:
            lp || child.status === 'proposed' || singleParent.person.status === 'proposed',
          branch: 'root',
        });
      }
    });

    // Build SpouseEdges between Gen -1 children and their adjacent spouses
    const addedChildSpousePairs = new Set<string>();
    for (const entry of orderedChildren) {
      if (!entry.spouseOfId) continue;
      const spNode = childNodesByPersonId.get(entry.person.id);
      const partnerNode = childNodesByPersonId.get(entry.spouseOfId);
      if (!spNode || !partnerNode) continue;
      const pk = couplePairKey(spNode.personId, partnerNode.personId);
      if (addedChildSpousePairs.has(pk)) continue;
      addedChildSpousePairs.add(pk);
      spouseEdges.push(buildSpouseEdgeBetween(partnerNode, spNode, genMinus1Nodes, 'root', 0));
    }
  }

  // Place collateral descendants (children of uncles/aunts/siblings on Gen g >= 1)
  // directly beneath their parents on Gen g - 1 without overlapping existing nodes.
  const placedMainIds = new Set<string>(nodes.map((n) => n.personId));
  const spouseEdgeByPair = new Map<string, SpouseEdge>();
  for (const se of spouseEdges) {
    spouseEdgeByPair.set(couplePairKey(se.personAId, se.personBId), se);
  }

  const findClearStartX = (
    targetGen: number,
    desiredX: number,
    groupW: number
  ): number => {
    const existing = nodes
      .filter((n) => n.generation === targetGen)
      .map((n) => ({ left: n.x, right: n.x + n.width }))
      .sort((a, b) => a.left - b.left);

    const isFree = (candidateX: number) => {
      if (candidateX < startX) return false;
      const candRight = candidateX + groupW;
      return existing.every(
        (ex) => candRight + groupGap <= ex.left || candidateX >= ex.right + groupGap
      );
    };

    const clampedDesired = Math.max(startX, desiredX);
    if (isFree(clampedDesired)) return clampedDesired;

    const candidates: number[] = [];
    for (const ex of existing) {
      const leftSnap = ex.left - groupGap - groupW;
      if (isFree(leftSnap)) candidates.push(leftSnap);
      const rightSnap = ex.right + groupGap;
      if (isFree(rightSnap)) candidates.push(rightSnap);
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => Math.abs(a - clampedDesired) - Math.abs(b - clampedDesired));
      return candidates[0];
    }
    const maxExistingRight = existing.reduce((acc, ex) => Math.max(acc, ex.right), startX);
    return maxExistingRight + groupGap;
  };

  for (let g = maxGen; g >= 1; g--) {
    const genNodesByPersonId = new Map<string, LayoutNode>();
    for (const n of nodes) {
      if (n.generation === g && !genNodesByPersonId.has(n.personId)) {
        genNodesByPersonId.set(n.personId, n);
      }
    }
    if (genNodesByPersonId.size === 0) continue;

    // Group unplaced children whose father or mother is on generation g
    const childrenByCouple = new Map<
      string,
      {
        fatherNode?: LayoutNode;
        motherNode?: LayoutNode;
        anchorX: number;
        branch: Exclude<TreeBranch, 'unlinked'>;
        children: Person[];
      }
    >();

    for (const person of Object.values(data.people)) {
      if (placedMainIds.has(person.id)) continue;
      const fatherNode = person.fatherId ? genNodesByPersonId.get(person.fatherId) : undefined;
      const motherNode = person.motherId ? genNodesByPersonId.get(person.motherId) : undefined;
      if (!fatherNode && !motherNode) continue;

      const key = `${fatherNode?.personId || ''}|${motherNode?.personId || ''}`;
      let group = childrenByCouple.get(key);
      if (!group) {
        let anchorX: number;
        if (fatherNode && motherNode) {
          const se = spouseEdgeByPair.get(couplePairKey(fatherNode.personId, motherNode.personId));
          anchorX = se
            ? se.unionX
            : (fatherNode.x + fatherNode.width / 2 + motherNode.x + motherNode.width / 2) / 2;
        } else {
          const single = (fatherNode || motherNode)!;
          anchorX = single.x + single.width / 2;
        }
        const parentBranch = (fatherNode || motherNode)!.branch;
        group = {
          fatherNode,
          motherNode,
          anchorX,
          branch: parentBranch === 'unlinked' ? 'root' : parentBranch,
          children: [],
        };
        childrenByCouple.set(key, group);
      }
      group.children.push(person);
    }

    const sortedGroups = Array.from(childrenByCouple.values()).sort(
      (a, b) => a.anchorX - b.anchorX
    );

    const targetGen = g - 1;
    const targetY = getRowY(targetGen);

    for (const group of sortedGroups) {
      const sortedKids = [...group.children].sort(compareByBirthDateAsc);
      const baseEntries: PositionedRowEntry[] = sortedKids.map((child) => ({
        person: child,
        isPrimary: false,
        isSpouse: false,
        coupleKey: `${group.fatherNode?.personId || ''}|${group.motherNode?.personId || ''}`,
      }));
      const expandedEntries = expandEntriesWithSpouses(baseEntries, data, placedMainIds);
      const relXs = computeRowPositions(expandedEntries, 0, cardWidth, hGap, groupGap, coupleGap);
      const groupW = relXs.length > 0 ? relXs[relXs.length - 1] + cardWidth : 0;
      const groupStartX = findClearStartX(targetGen, group.anchorX - groupW / 2, groupW);

      const newNodesByPersonId = new Map<string, LayoutNode>();
      const newGroupNodes: LayoutNode[] = [];

      expandedEntries.forEach((entry, idx) => {
        const p = entry.person;
        const nodeKey = `collateral.g${targetGen}.${p.id}`;
        const node: LayoutNode = {
          nodeKey,
          personId: p.id,
          person: p,
          generation: targetGen,
          branch: group.branch,
          x: groupStartX + (relXs[idx] ?? 0),
          y: targetY,
          width: cardWidth,
          height: cardHeight,
          hasParents: Boolean(p.fatherId || p.motherId),
          hasProposedParent: Boolean(
            (group.fatherNode && group.fatherNode.person.status === 'proposed') ||
              (group.motherNode && group.motherNode.person.status === 'proposed')
          ),
          isCollapsed: false,
          isCommonAncestor: false,
          isSpouseNode: entry.isSpouse,
        };
        nodes.push(node);
        newGroupNodes.push(node);
        newNodesByPersonId.set(p.id, node);
        placedMainIds.add(p.id);

        if (entry.isSpouse) return;

        const bendY = targetY - vGap * 0.48;
        if (group.fatherNode && group.motherNode) {
          const se = spouseEdgeByPair.get(
            couplePairKey(group.fatherNode.personId, group.motherNode.personId)
          );
          const bothLinkProposed = Boolean(p.fatherLinkProposed || p.motherLinkProposed);
          if (se) {
            edges.push({
              id: `${nodeKey}->${se.id}`,
              fromNodeKey: nodeKey,
              toNodeKey: se.id,
              childPersonId: p.id,
              linkType: 'both',
              linkProposed: bothLinkProposed,
              fromX: node.x + node.width / 2,
              fromY: node.y,
              toX: se.unionX,
              toY: se.unionY,
              bendY,
              proposed:
                bothLinkProposed ||
                p.status === 'proposed' ||
                group.fatherNode.person.status === 'proposed' ||
                group.motherNode.person.status === 'proposed',
              branch: group.branch,
            });
          } else {
            for (const [pNode, role] of [
              [group.fatherNode, 'father'] as const,
              [group.motherNode, 'mother'] as const,
            ]) {
              const lp =
                role === 'father'
                  ? Boolean(p.fatherLinkProposed)
                  : Boolean(p.motherLinkProposed);
              edges.push({
                id: `${nodeKey}->${pNode.nodeKey}`,
                fromNodeKey: nodeKey,
                toNodeKey: pNode.nodeKey,
                childPersonId: p.id,
                linkType: role,
                linkProposed: lp,
                fromX: node.x + node.width / 2,
                fromY: node.y,
                toX: pNode.x + pNode.width / 2,
                toY: pNode.y + pNode.height,
                bendY,
                proposed: lp || p.status === 'proposed' || pNode.person.status === 'proposed',
                branch: group.branch,
              });
            }
          }
        } else {
          const singleParent = (group.fatherNode || group.motherNode)!;
          const role: 'father' | 'mother' = group.fatherNode ? 'father' : 'mother';
          const lp =
            role === 'father' ? Boolean(p.fatherLinkProposed) : Boolean(p.motherLinkProposed);
          edges.push({
            id: `${nodeKey}->${singleParent.nodeKey}`,
            fromNodeKey: nodeKey,
            toNodeKey: singleParent.nodeKey,
            childPersonId: p.id,
            linkType: role,
            linkProposed: lp,
            fromX: node.x + node.width / 2,
            fromY: node.y,
            toX: singleParent.x + singleParent.width / 2,
            toY: singleParent.y + singleParent.height,
            bendY,
            proposed: lp || p.status === 'proposed' || singleParent.person.status === 'proposed',
            branch: group.branch,
          });
        }
      });

      // SpouseEdges for any collateral child + spouse pairs
      for (const entry of expandedEntries) {
        if (!entry.spouseOfId) continue;
        const spNode = newNodesByPersonId.get(entry.person.id);
        const partnerNode = newNodesByPersonId.get(entry.spouseOfId);
        if (!spNode || !partnerNode) continue;
        const pk = couplePairKey(spNode.personId, partnerNode.personId);
        if (spouseEdgeByPair.has(pk)) continue;
        const se = buildSpouseEdgeBetween(partnerNode, spNode, newGroupNodes, group.branch, 0);
        spouseEdges.push(se);
        spouseEdgeByPair.set(pk, se);
      }
    }
  }

  const rows: GenerationRow[] = [];
  for (let g = minGen; g <= maxGen; g++) {
    const meta = getGenerationMeta(g);
    rows.push({
      generation: g,
      numberLabel: meta.numberLabel,
      fullLabel: meta.fullLabel,
      shortLabel: meta.shortLabel,
      y: getRowY(g),
      height: rowHeightByGen.get(g) ?? cardHeight,
    });
  }

  // Place unlinked / disconnected people on the RIGHT side of the tree (never counting collapsed ancestors)
  const allConnectedIds = collectAllConnectedPersonIds(data, maxDepth);
  const unlinkedPeople = Object.values(data.people)
    .filter((p) => !allConnectedIds.has(p.id))
    .sort((a, b) => getFullName(a).localeCompare(getFullName(b)));

  let unlinkedZone: UnlinkedZone | null = null;
  let maxBottomY = nodes.reduce((acc, n) => Math.max(acc, n.y + n.height), yCursor);

  if (unlinkedPeople.length > 0) {
    const mainTreeMaxRightX = nodes.reduce(
      (acc, n) => Math.max(acc, n.x + n.width),
      startX + cardWidth
    );
    const dividerGap = mode === 'mobile' ? 40 : 68;
    const dividerX = mainTreeMaxRightX + dividerGap;
    const zoneStartX = dividerX + dividerGap;
    const headerHeight = 42;
    const zoneTopY = canvasPadding;
    const cols = unlinkedPeople.length <= 4 ? 1 : 2;
    const unlinkedVGap = Math.round(vGap * 0.45);

    unlinkedPeople.forEach((person, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const ux = zoneStartX + col * (cardWidth + hGap);
      const uy = zoneTopY + headerHeight + row * (cardHeight + unlinkedVGap);

      const father = person.fatherId ? data.people[person.fatherId] : undefined;
      const mother = person.motherId ? data.people[person.motherId] : undefined;

      nodes.push({
        nodeKey: `unlinked.${person.id}`,
        personId: person.id,
        person,
        generation: -99,
        branch: 'unlinked',
        x: ux,
        y: uy,
        width: cardWidth,
        height: cardHeight,
        hasParents: Boolean(father || mother),
        hasProposedParent: Boolean(
          (father && father.status === 'proposed') || (mother && mother.status === 'proposed')
        ),
        isCollapsed: false,
        isCommonAncestor: false,
      });
    });

    const totalUnlinkedRows = Math.ceil(unlinkedPeople.length / cols);
    const zoneWidth = cols * cardWidth + Math.max(0, cols - 1) * hGap;
    const zoneHeight =
      headerHeight +
      totalUnlinkedRows * cardHeight +
      Math.max(0, totalUnlinkedRows - 1) * unlinkedVGap;

    unlinkedZone = {
      dividerX,
      x: zoneStartX,
      y: zoneTopY,
      width: zoneWidth,
      height: zoneHeight,
      count: unlinkedPeople.length,
    };

    maxBottomY = Math.max(maxBottomY, zoneTopY + zoneHeight);
  }

  const maxRightX = nodes.reduce((acc, n) => Math.max(acc, n.x + n.width), startX + cardWidth);
  const totalWidth = maxRightX + canvasPadding;
  const totalHeight = maxBottomY + canvasPadding;

  return {
    nodes,
    edges,
    spouseEdges,
    rows,
    unlinkedZone,
    width: Math.max(totalWidth, mode === 'mobile' ? 360 : 720),
    height: Math.max(totalHeight, 480),
    rootNode,
  };
}
