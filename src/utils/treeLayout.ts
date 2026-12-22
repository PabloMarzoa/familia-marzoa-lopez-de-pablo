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
      cardHeight: 168,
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
      cardHeight: 164,
      hGap: 22,
      vGap: 70,
      labelGutter: 218,
      canvasPadding: 56,
    };
  }
  return {
    mode,
    cardWidth: 280,
    cardHeight: 128,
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

export interface LayoutNode {
  nodeKey: string;
  personId: string;
  person: Person;
  generation: number; // -1 = children of root, 0 = root & siblings, 1 = parents, 2 = grandparents...
  branch: 'root' | 'paternal' | 'maternal';
  x: number;
  y: number;
  width: number;
  height: number;
  hasParents: boolean;
  hasProposedParent: boolean;
  isCollapsed: boolean;
  isCommonAncestor: boolean;
}

export interface LayoutEdge {
  id: string;
  fromNodeKey: string; // child (lower)
  toNodeKey: string; // parent (upper)
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  proposed: boolean;
  branch: 'root' | 'paternal' | 'maternal';
}

export interface GenerationRow {
  generation: number;
  numberLabel: string;
  fullLabel: string;
  shortLabel: string;
  y: number;
  height: number;
}

export interface TreeLayoutResult {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  rows: GenerationRow[];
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
  const match = dateStr.match(/\b(1[0-9]{3}|20[0-9]{2})\b/);
  if (match) {
    const prefix = dateStr.trim().toLowerCase().startsWith('c.') ? 'c. ' : '';
    return `${prefix}${match[1]}`;
  }
  return dateStr.trim();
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

export function getFullName(person: Person): string {
  return [person.firstName, person.lastName].filter(Boolean).join(' ').trim() || 'Sin nombre';
}

export function getPrimarySurname(person: Person): string {
  const last = (person.lastName || '').trim();
  if (last) {
    return last.split(/\s+/)[0];
  }
  return (person.firstName || 'Sin apellido').trim();
}

interface InternalTreeNode {
  nodeKey: string;
  personId: string;
  person: Person;
  generation: number;
  branch: 'root' | 'paternal' | 'maternal';
  parents: InternalTreeNode[];
  siblingGroup: Person[]; // includes person itself, sorted oldest (left) -> youngest (right)
  hasParents: boolean;
  hasProposedParent: boolean;
  isCollapsed: boolean;
  subtreeWidth: number;
  groupLeftX: number;
  xCenter: number; // X center of the primary person inside siblingGroup
}

export function buildBottomUpLayout(
  data: FamilyTreeData,
  collapsedKeys: Set<string>,
  mode: LayoutMode = 'desktop',
  maxDepth = 8
): TreeLayoutResult {
  const metrics = getLayoutMetrics(mode);
  const { cardWidth, cardHeight, hGap, vGap, labelGutter, canvasPadding } = metrics;

  const rootPerson = data.people[data.rootPersonId];
  if (!rootPerson) {
    return { nodes: [], edges: [], rows: [], width: 800, height: 600, rootNode: null };
  }

  const personOccurrences = new Map<string, number>();
  let maxGen = 0;

  // Direct children of rootPerson and rootPerson's siblings (shown in row -1 below Gen 0, sorted oldest -> youngest)
  const rootGenIds = new Set<string>([
    rootPerson.id,
    ...getSiblings(data, rootPerson).map((s) => s.id),
  ]);
  const rootChildren = Object.values(data.people)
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
    branch: 'root' | 'paternal' | 'maternal',
    ancestorsInPath: Set<string>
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

    if (!isCollapsed && generation < maxDepth) {
      const nextAncestors = new Set(ancestorsInPath);
      nextAncestors.add(person.id);

      if (father && !nextAncestors.has(father.id)) {
        const nextBranch = generation === 0 ? 'paternal' : branch;
        parents.push(
          buildSubtree(father, generation + 1, `${pathKey}.F`, nextBranch, nextAncestors)
        );
      }
      if (mother && !nextAncestors.has(mother.id)) {
        const nextBranch = generation === 0 ? 'maternal' : branch;
        parents.push(
          buildSubtree(mother, generation + 1, `${pathKey}.M`, nextBranch, nextAncestors)
        );
      }
    }

    // Always include siblings at every generation (even if parents are collapsed or they have no children)
    const extraSiblings = getSiblings(data, person);
    const siblingGroup = [person, ...extraSiblings].sort(compareByBirthDateAsc);

    for (const sib of siblingGroup) {
      personOccurrences.set(sib.id, (personOccurrences.get(sib.id) || 0) + 1);
    }

    const groupWidth =
      siblingGroup.length * cardWidth + Math.max(0, siblingGroup.length - 1) * hGap;

    let parentsWidth = 0;
    if (parents.length === 1) {
      parentsWidth = parents[0].subtreeWidth;
    } else if (parents.length === 2) {
      parentsWidth = parents[0].subtreeWidth + hGap + parents[1].subtreeWidth;
    }

    const childrenWidth =
      generation === 0 && rootChildren.length > 0
        ? rootChildren.length * cardWidth + (rootChildren.length - 1) * hGap
        : 0;

    const subtreeWidth = Math.max(groupWidth, parentsWidth, childrenWidth);

    return {
      nodeKey: pathKey,
      personId: person.id,
      person,
      generation,
      branch,
      parents,
      siblingGroup,
      hasParents,
      hasProposedParent,
      isCollapsed,
      subtreeWidth,
      groupLeftX: 0,
      xCenter: 0,
    };
  }

  const rootInternal = buildSubtree(rootPerson, 0, 'root', 'root', new Set());

  function assignX(node: InternalTreeNode, leftX: number) {
    const groupWidth =
      node.siblingGroup.length * cardWidth + Math.max(0, node.siblingGroup.length - 1) * hGap;

    if (node.parents.length === 1) {
      const pLeft = leftX + (node.subtreeWidth - node.parents[0].subtreeWidth) / 2;
      assignX(node.parents[0], pLeft);
    } else if (node.parents.length === 2) {
      const combinedParentsW = node.parents[0].subtreeWidth + hGap + node.parents[1].subtreeWidth;
      const pLeft = leftX + (node.subtreeWidth - combinedParentsW) / 2;
      assignX(node.parents[0], pLeft);
      assignX(node.parents[1], pLeft + node.parents[0].subtreeWidth + hGap);
    }

    // Center sibling group within its subtree slot
    node.groupLeftX = leftX + (node.subtreeWidth - groupWidth) / 2;
    const primaryIdx = Math.max(
      0,
      node.siblingGroup.findIndex((p) => p.id === node.personId)
    );
    node.xCenter = node.groupLeftX + primaryIdx * (cardWidth + hGap) + cardWidth / 2;
  }

  const startX = canvasPadding + labelGutter;
  assignX(rootInternal, startX);

  const minGen = rootChildren.length > 0 ? -1 : 0;
  const rowStep = cardHeight + vGap;
  const getRowY = (gen: number) => canvasPadding + (maxGen - gen) * rowStep;

  const nodes: LayoutNode[] = [];
  const edges: LayoutEdge[] = [];

  function flatten(node: InternalTreeNode): LayoutNode {
    const y = getRowY(node.generation);
    const parentLayouts = node.parents.map((p) => flatten(p));

    let primaryLayout!: LayoutNode;

    node.siblingGroup.forEach((sib, idx) => {
      const isPrimary = sib.id === node.personId;
      const sibKey = isPrimary ? node.nodeKey : `${node.nodeKey}.S.${sib.id}`;
      const x = node.groupLeftX + idx * (cardWidth + hGap);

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
      };

      nodes.push(layoutNode);
      if (isPrimary) {
        primaryLayout = layoutNode;
      }

      // Connect each sibling upward to whichever expanded parent(s) match their fatherId / motherId
      for (const parentLayout of parentLayouts) {
        if (sib.fatherId === parentLayout.personId || sib.motherId === parentLayout.personId) {
          edges.push({
            id: `${sibKey}->${parentLayout.nodeKey}`,
            fromNodeKey: sibKey,
            toNodeKey: parentLayout.nodeKey,
            fromX: layoutNode.x + layoutNode.width / 2,
            fromY: layoutNode.y,
            toX: parentLayout.x + parentLayout.width / 2,
            toY: parentLayout.y + parentLayout.height,
            proposed: parentLayout.person.status === 'proposed' || sib.status === 'proposed',
            branch: parentLayout.branch,
          });
        }
      }
    });

    return primaryLayout;
  }

  const rootNode = flatten(rootInternal);

  // Place direct children of Gen 0 (root & siblings) in row -1 (below Gen 0), sorted oldest -> youngest
  if (rootChildren.length > 0 && rootNode) {
    const childY = getRowY(-1);
    const childrenTotalW =
      rootChildren.length * cardWidth + (rootChildren.length - 1) * hGap;
    const desiredStartX = rootNode.x + rootNode.width / 2 - childrenTotalW / 2;
    const childStartX = Math.max(startX, desiredStartX);
    const gen0NodesByPersonId = new Map(
      nodes.filter((n) => n.generation === 0).map((n) => [n.personId, n])
    );

    rootChildren.forEach((child, idx) => {
      const childKey = `root.C.${child.id}`;
      const cx = childStartX + idx * (cardWidth + hGap);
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

      const parentNodes: LayoutNode[] = [];
      if (child.fatherId && gen0NodesByPersonId.has(child.fatherId)) {
        parentNodes.push(gen0NodesByPersonId.get(child.fatherId)!);
      }
      if (child.motherId && gen0NodesByPersonId.has(child.motherId)) {
        parentNodes.push(gen0NodesByPersonId.get(child.motherId)!);
      }
      if (parentNodes.length === 0) {
        parentNodes.push(rootNode);
      }

      for (const pNode of parentNodes) {
        edges.push({
          id: `${childKey}->${pNode.nodeKey}`,
          fromNodeKey: childKey,
          toNodeKey: pNode.nodeKey,
          fromX: childNode.x + childNode.width / 2,
          fromY: childNode.y,
          toX: pNode.x + pNode.width / 2,
          toY: pNode.y + pNode.height,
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

  const maxRightX = nodes.reduce((acc, n) => Math.max(acc, n.x + n.width), startX + cardWidth);
  const totalWidth = maxRightX + canvasPadding;
  const rowCount = maxGen - minGen + 1;
  const totalHeight = canvasPadding * 2 + rowCount * cardHeight + Math.max(0, rowCount - 1) * vGap;

  return {
    nodes,
    edges,
    rows,
    width: Math.max(totalWidth, mode === 'mobile' ? 360 : 720),
    height: Math.max(totalHeight, 480),
    rootNode,
  };
}
