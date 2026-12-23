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
      cardWidth: 170,
      cardHeight: 180,
      hGap: 16,
      vGap: 62,
      labelGutter: 104,
      canvasPadding: 36,
    };
  }
  if (mode === 'tablet') {
    return {
      mode,
      cardWidth: 204,
      cardHeight: 176,
      hGap: 22,
      vGap: 70,
      labelGutter: 218,
      canvasPadding: 56,
    };
  }
  return {
    mode,
    cardWidth: 280,
    cardHeight: 144,
    hGap: 28,
    vGap: 78,
    labelGutter: 248,
    canvasPadding: 90,
  };
}

export const CARD_WIDTH = 280;
export const CARD_HEIGHT = 128;
export const H_GAP = 28;
export const V_GAP = 78;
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
  return [person.firstName, person.lastName].filter(Boolean).join(' ').trim() || 'Sin nombre';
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
  const last = (person.lastName || '').trim();
  if (!last) {
    return [(person.firstName || 'Sin apellido').trim(), ''];
  }

  const tokens = last.split(/\s+/);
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
    return [chunks[0] || last, ''];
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

function couplePairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
}

interface PositionedRowEntry {
  person: Person;
  isPrimary: boolean;
  isSpouse: boolean;
  coupleKey: string; // used to insert extra visual spacing between different parent-couple groups
}

interface InternalTreeNode {
  nodeKey: string;
  personId: string;
  person: Person;
  generation: number;
  branch: Exclude<TreeBranch, 'unlinked'>;
  parents: InternalTreeNode[]; // ordered left-to-right: [...fatherExtraSpouses, father, mother, ...motherExtraSpouses]
  parentCouples: Array<[string, string]>; // pairs of parent personIds who are spouses
  rowEntries: PositionedRowEntry[]; // cards rendered at this node's generation (siblings + root spouses if gen 0)
  hasParents: boolean;
  hasProposedParent: boolean;
  isCollapsed: boolean;
  isSpouseNode: boolean;
  subtreeWidth: number;
  groupWidth: number;
  groupLeftX: number;
  xCenter: number;
}

function computeRowWidth(
  entries: PositionedRowEntry[],
  cardWidth: number,
  hGap: number,
  groupGap: number
): number {
  if (entries.length === 0) return 0;
  let w = entries.length * cardWidth;
  for (let i = 1; i < entries.length; i++) {
    const differentGroup =
      entries[i].coupleKey !== entries[i - 1].coupleKey &&
      !entries[i].isSpouse &&
      !entries[i - 1].isSpouse;
    w += differentGroup ? groupGap : hGap;
  }
  return w;
}

function computeRowPositions(
  entries: PositionedRowEntry[],
  startX: number,
  cardWidth: number,
  hGap: number,
  groupGap: number
): number[] {
  const xs: number[] = [];
  let cursor = startX;
  for (let i = 0; i < entries.length; i++) {
    if (i > 0) {
      const differentGroup =
        entries[i].coupleKey !== entries[i - 1].coupleKey &&
        !entries[i].isSpouse &&
        !entries[i - 1].isSpouse;
      cursor += differentGroup ? groupGap : hGap;
    }
    xs.push(cursor);
    cursor += cardWidth;
  }
  return xs;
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
  for (const id of gen0Ids) connected.add(id);

  // Gen -1 children of Gen 0
  for (const p of Object.values(data.people)) {
    if (
      !gen0Ids.has(p.id) &&
      ((p.fatherId && gen0Ids.has(p.fatherId)) || (p.motherId && gen0Ids.has(p.motherId)))
    ) {
      connected.add(p.id);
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
  const groupGap = Math.round(hGap * 1.85);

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

  function buildSubtree(
    person: Person,
    generation: number,
    pathKey: string,
    branch: Exclude<TreeBranch, 'unlinked'>,
    ancestorsInPath: Set<string>,
    options: { includeSiblings: boolean; isSpouseNode?: boolean } = { includeSiblings: true }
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

      // Father's other spouses (e.g., grandfather's 2nd wife) placed on the LEFT of father
      if (father && !nextAncestors.has(father.id)) {
        const fatherExtraSpouses = getSpouses(data, father).filter(
          (sp) => sp.id !== mother?.id && !nextAncestors.has(sp.id) && !addedParentIds.has(sp.id)
        );
        // Place extra spouses from left to right, closest to father last
        for (const sp of [...fatherExtraSpouses].reverse()) {
          addedParentIds.add(sp.id);
          parents.push(
            buildSubtree(sp, generation + 1, `${pathKey}.FS.${sp.id}`, fatherBranch, nextAncestors, {
              includeSiblings: false,
              isSpouseNode: true,
            })
          );
          parentCouples.push([sp.id, father.id]);
        }

        addedParentIds.add(father.id);
        parents.push(
          buildSubtree(father, generation + 1, `${pathKey}.F`, fatherBranch, nextAncestors, {
            includeSiblings: true,
          })
        );
      }

      if (mother && !nextAncestors.has(mother.id) && !addedParentIds.has(mother.id)) {
        addedParentIds.add(mother.id);
        parents.push(
          buildSubtree(mother, generation + 1, `${pathKey}.M`, motherBranch, nextAncestors, {
            includeSiblings: true,
          })
        );
        if (father && !nextAncestors.has(father.id)) {
          parentCouples.push([father.id, mother.id]);
        }

        // Mother's other spouses placed on the RIGHT of mother
        const motherExtraSpouses = getSpouses(data, mother).filter(
          (sp) => sp.id !== father?.id && !nextAncestors.has(sp.id) && !addedParentIds.has(sp.id)
        );
        for (const sp of motherExtraSpouses) {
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
        // Preserve birth-date order among root and siblings when root has no spouses
        rowEntries = orderSiblingsByParentSlots([person, ...rootSibs], parentIdsInOrder).map(
          (entry) => ({
            ...entry,
            isPrimary: entry.person.id === person.id,
          })
        );
      } else {
        // Keep root + spouses together as a clean adjacent cluster, with siblings on the left
        rowEntries = [...siblingEntries, ...clusterEntries];
      }
    } else if (options.includeSiblings) {
      const extraSiblings = getSiblings(data, person);
      const allSibs = [person, ...extraSiblings];
      rowEntries = orderSiblingsByParentSlots(allSibs, parentIdsInOrder).map((entry) => ({
        ...entry,
        isPrimary: entry.person.id === person.id,
      }));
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

    for (const entry of rowEntries) {
      personOccurrences.set(entry.person.id, (personOccurrences.get(entry.person.id) || 0) + 1);
    }

    const groupWidth = computeRowWidth(rowEntries, cardWidth, hGap, groupGap);

    let parentsWidth = 0;
    if (parents.length > 0) {
      parentsWidth =
        parents.reduce((sum, p) => sum + p.subtreeWidth, 0) +
        Math.max(0, parents.length - 1) * hGap;
    }

    let childrenWidth = 0;
    if (generation === 0 && rootChildrenRaw.length > 0) {
      const gen0Order = rowEntries.map((e) => e.person.id);
      const orderedChildren = orderSiblingsByParentSlots(rootChildrenRaw, gen0Order);
      childrenWidth = computeRowWidth(orderedChildren, cardWidth, hGap, groupGap);
    }

    const subtreeWidth = Math.max(groupWidth, parentsWidth, childrenWidth);

    return {
      nodeKey: pathKey,
      personId: person.id,
      person,
      generation,
      branch,
      parents,
      parentCouples,
      rowEntries,
      hasParents,
      hasProposedParent,
      isCollapsed,
      isSpouseNode: Boolean(options.isSpouseNode),
      subtreeWidth,
      groupWidth,
      groupLeftX: 0,
      xCenter: 0,
    };
  }

  const rootInternal = buildSubtree(rootPerson, 0, 'root', 'root', new Set(), {
    includeSiblings: true,
  });

  function assignX(node: InternalTreeNode, leftX: number) {
    if (node.parents.length > 0) {
      const combinedParentsW =
        node.parents.reduce((sum, p) => sum + p.subtreeWidth, 0) +
        Math.max(0, node.parents.length - 1) * hGap;
      let cursor = leftX + (node.subtreeWidth - combinedParentsW) / 2;
      for (const p of node.parents) {
        assignX(p, cursor);
        cursor += p.subtreeWidth + hGap;
      }
    }

    node.groupLeftX = leftX + (node.subtreeWidth - node.groupWidth) / 2;
    const xs = computeRowPositions(node.rowEntries, node.groupLeftX, cardWidth, hGap, groupGap);
    const primaryIdx = Math.max(
      0,
      node.rowEntries.findIndex((e) => e.isPrimary)
    );
    node.xCenter = (xs[primaryIdx] ?? node.groupLeftX) + cardWidth / 2;
  }

  const startX = canvasPadding + labelGutter;
  assignX(rootInternal, startX);

  const minGen = rootChildrenRaw.length > 0 ? -1 : 0;
  const rowStep = cardHeight + vGap;
  const getRowY = (gen: number) => canvasPadding + (maxGen - gen) * rowStep;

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

    const proposed = leftNode.person.status === 'proposed' || rightNode.person.status === 'proposed';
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
    const parentByPersonId = new Map<string, LayoutNode>();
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
    const xs = computeRowPositions(node.rowEntries, node.groupLeftX, cardWidth, hGap, groupGap);

    node.rowEntries.forEach((entry, idx) => {
      const sib = entry.person;
      const isPrimary = entry.isPrimary;
      const sibKey = isPrimary
        ? node.nodeKey
        : entry.isSpouse
          ? `${node.nodeKey}.SP.${sib.id}`
          : `${node.nodeKey}.S.${sib.id}`;
      const x = xs[idx];

      const sibFather = sib.fatherId ? data.people[sib.fatherId] : undefined;
      const sibMother = sib.motherId ? data.people[sib.motherId] : undefined;

      const layoutNode: LayoutNode = {
        nodeKey: sibKey,
        personId: sib.id,
        person: sib,
        generation: node.generation,
        branch: node.branch,
        x,
        y,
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
      if (isPrimary) {
        primaryLayout = layoutNode;
      }

      // Connect non-spouse entries upward to their parents (via couple union midpoint when both parents exist!)
      if (!entry.isSpouse && parentPrimaryLayouts.length > 0) {
        const matchedFather = sib.fatherId ? parentByPersonId.get(sib.fatherId) : undefined;
        const matchedMother = sib.motherId ? parentByPersonId.get(sib.motherId) : undefined;
        const bendY = layoutNode.y - vGap * 0.48;

        if (matchedFather && matchedMother) {
          const pairKey = couplePairKey(matchedFather.personId, matchedMother.personId);
          const unionEdge = coupleEdgeByPair.get(pairKey);
          if (unionEdge) {
            edges.push({
              id: `${sibKey}->${unionEdge.id}`,
              fromNodeKey: sibKey,
              toNodeKey: unionEdge.id,
              fromX: layoutNode.x + layoutNode.width / 2,
              fromY: layoutNode.y,
              toX: unionEdge.unionX,
              toY: unionEdge.unionY,
              bendY,
              proposed:
                unionEdge.proposed || sib.status === 'proposed',
              branch: unionEdge.branch,
            });
          } else {
            for (const pl of [matchedFather, matchedMother]) {
              edges.push({
                id: `${sibKey}->${pl.nodeKey}`,
                fromNodeKey: sibKey,
                toNodeKey: pl.nodeKey,
                fromX: layoutNode.x + layoutNode.width / 2,
                fromY: layoutNode.y,
                toX: pl.x + pl.width / 2,
                toY: pl.y + pl.height,
                bendY,
                proposed: pl.person.status === 'proposed' || sib.status === 'proposed',
                branch: pl.branch === 'unlinked' ? 'root' : pl.branch,
              });
            }
          }
        } else {
          const singleParent = matchedFather || matchedMother;
          if (singleParent) {
            edges.push({
              id: `${sibKey}->${singleParent.nodeKey}`,
              fromNodeKey: sibKey,
              toNodeKey: singleParent.nodeKey,
              fromX: layoutNode.x + layoutNode.width / 2,
              fromY: layoutNode.y,
              toX: singleParent.x + singleParent.width / 2,
              toY: singleParent.y + singleParent.height,
              bendY,
              proposed: singleParent.person.status === 'proposed' || sib.status === 'proposed',
              branch: singleParent.branch === 'unlinked' ? 'root' : singleParent.branch,
            });
          }
        }
      }
    });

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

  // Place direct children of Gen 0 in row -1 (below Gen 0), grouped by parent couple!
  if (rootChildrenRaw.length > 0 && rootNode) {
    const childY = getRowY(-1);
    const gen0IdsInOrder = gen0Nodes.map((n) => n.personId);
    const orderedChildren = orderSiblingsByParentSlots(rootChildrenRaw, gen0IdsInOrder);
    const childrenTotalW = computeRowWidth(orderedChildren, cardWidth, hGap, groupGap);

    // Center children under the root + spouses cluster (or rootNode)
    const clusterNodes = gen0Nodes.filter(
      (n) => n.personId === rootNode.personId || rootSpouses.some((s) => s.id === n.personId)
    );
    const clusterMinX = Math.min(...clusterNodes.map((n) => n.x));
    const clusterMaxX = Math.max(...clusterNodes.map((n) => n.x + n.width));
    const clusterCenterX = (clusterMinX + clusterMaxX) / 2;

    const desiredStartX = clusterCenterX - childrenTotalW / 2;
    const childStartX = Math.max(startX, desiredStartX);
    const childXs = computeRowPositions(orderedChildren, childStartX, cardWidth, hGap, groupGap);

    orderedChildren.forEach((entry, idx) => {
      const child = entry.person;
      const childKey = `root.C.${child.id}`;
      const cx = childXs[idx];
      const childNode: LayoutNode = {
        nodeKey: childKey,
        personId: child.id,
        person: child,
        generation: -1,
        branch: 'root',
        x: cx,
        y: childY,
        width: cardWidth,
        height: cardHeight,
        hasParents: Boolean(child.fatherId || child.motherId),
        hasProposedParent: false,
        isCollapsed: false,
        isCommonAncestor: false,
      };
      nodes.push(childNode);

      const matchedFather = child.fatherId ? gen0NodesByPersonId.get(child.fatherId) : undefined;
      const matchedMother = child.motherId ? gen0NodesByPersonId.get(child.motherId) : undefined;
      const bendY = childNode.y - vGap * 0.48;

      if (matchedFather && matchedMother) {
        const pairKey = couplePairKey(matchedFather.personId, matchedMother.personId);
        const unionEdge = gen0CoupleEdgeByPair.get(pairKey);
        if (unionEdge) {
          edges.push({
            id: `${childKey}->${unionEdge.id}`,
            fromNodeKey: childKey,
            toNodeKey: unionEdge.id,
            fromX: childNode.x + childNode.width / 2,
            fromY: childNode.y,
            toX: unionEdge.unionX,
            toY: unionEdge.unionY,
            bendY,
            proposed: child.status === 'proposed' || unionEdge.proposed,
            branch: 'root',
          });
        } else {
          for (const pNode of [matchedFather, matchedMother]) {
            edges.push({
              id: `${childKey}->${pNode.nodeKey}`,
              fromNodeKey: childKey,
              toNodeKey: pNode.nodeKey,
              fromX: childNode.x + childNode.width / 2,
              fromY: childNode.y,
              toX: pNode.x + pNode.width / 2,
              toY: pNode.y + pNode.height,
              bendY,
              proposed: child.status === 'proposed',
              branch: 'root',
            });
          }
        }
      } else {
        const singleParent = matchedFather || matchedMother || rootNode;
        edges.push({
          id: `${childKey}->${singleParent.nodeKey}`,
          fromNodeKey: childKey,
          toNodeKey: singleParent.nodeKey,
          fromX: childNode.x + childNode.width / 2,
          fromY: childNode.y,
          toX: singleParent.x + singleParent.width / 2,
          toY: singleParent.y + singleParent.height,
          bendY,
          proposed: child.status === 'proposed',
          branch: 'root',
        });
      }
    });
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
      height: cardHeight,
    });
  }

  // Place unlinked / disconnected people on the RIGHT side of the tree (never counting collapsed ancestors)
  const allConnectedIds = collectAllConnectedPersonIds(data, maxDepth);
  const unlinkedPeople = Object.values(data.people)
    .filter((p) => !allConnectedIds.has(p.id))
    .sort((a, b) => getFullName(a).localeCompare(getFullName(b)));

  let unlinkedZone: UnlinkedZone | null = null;
  let maxBottomY =
    canvasPadding + (maxGen - minGen + 1) * cardHeight + Math.max(0, maxGen - minGen) * vGap;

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
