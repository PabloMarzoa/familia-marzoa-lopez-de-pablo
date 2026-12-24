import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronsDownUp,
  ChevronsUpDown,
  Crosshair,
  Download,
  Ellipsis,
  Filter,
  HelpCircle,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Scan,
  Search,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type { FamilyTreeData } from '../types/family';
import {
  buildBottomUpLayout,
  getFullName,
  getLayoutMetrics,
  getLayoutMode,
  getZoomTier,
  type LayoutEdge,
  type LayoutNode,
  type SpouseEdge,
  type ZoomTier,
} from '../utils/treeLayout';
import { PersonCard } from './PersonCard';
import { Minimap } from './Minimap';

export type HighlightMode = 'all' | 'paternal' | 'maternal' | 'proposed';

interface TreeCanvasProps {
  tree: FamilyTreeData;
  selectedPersonId: string | null;
  onSelectPerson: (personId: string) => void;
  onQuickAddParent: (personId: string) => void;
  onOpenNewPersonModal: () => void;
  onRequestImportFile: (file: File) => void;
  onToggleEdgeProposed: (edge: LayoutEdge) => void;
  onToggleSpouseProposed: (se: SpouseEdge) => void;
}

const MIN_ZOOM = 0.24;
const MAX_ZOOM = 3.2;

const TIER_LABELS: Record<ZoomTier, string> = {
  macro: 'Vista general',
  surname: 'Apellidos',
  name: 'Nombres',
  standard: 'Estándar',
  detail: 'Detalle máximo',
};

function buildOrthogonalUpPath(edge: LayoutEdge): string {
  const { fromX, fromY, toX, toY, bendY } = edge;
  const midY = Number.isFinite(bendY) ? bendY : fromY + (toY - fromY) / 2;

  if (Math.abs(fromX - toX) < 1) {
    return `M ${fromX} ${fromY} L ${toX} ${toY}`;
  }

  const r = Math.min(12, Math.abs(toX - fromX) / 2, Math.abs(fromY - midY), Math.abs(midY - toY));
  const dirX = toX > fromX ? 1 : -1;

  return [
    `M ${fromX} ${fromY}`,
    `L ${fromX} ${midY + r}`,
    `Q ${fromX} ${midY} ${fromX + dirX * r} ${midY}`,
    `L ${toX - dirX * r} ${midY}`,
    `Q ${toX} ${midY} ${toX} ${midY - r}`,
    `L ${toX} ${toY}`,
  ].join(' ');
}

function buildSpouseEdgePath(se: SpouseEdge): string {
  if (se.style === 'direct') {
    return `M ${se.leftX} ${se.y} L ${se.rightX} ${se.y}`;
  }
  const r = Math.min(10, Math.abs(se.rightX - se.leftX) / 4, Math.abs(se.y - se.cardBottomY));
  return [
    `M ${se.leftX} ${se.cardBottomY}`,
    `L ${se.leftX} ${se.y - r}`,
    `Q ${se.leftX} ${se.y} ${se.leftX + r} ${se.y}`,
    `L ${se.rightX - r} ${se.y}`,
    `Q ${se.rightX} ${se.y} ${se.rightX} ${se.y - r}`,
    `L ${se.rightX} ${se.cardBottomY}`,
  ].join(' ');
}

function getInitialCollapsedKeys(viewportWidth: number): Set<string> {
  // On mobile & tablet, start with 3 generations visible (INICIO, PADRES, ABUELOS) like alvarez.page
  if (viewportWidth < 1024) {
    return new Set(['root.F.F', 'root.F.M', 'root.M.F', 'root.M.M']);
  }
  return new Set();
}

export function TreeCanvas({
  tree,
  selectedPersonId,
  onSelectPerson,
  onQuickAddParent,
  onOpenNewPersonModal,
  onRequestImportFile,
  onToggleEdgeProposed,
  onToggleSpouseProposed,
}: TreeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Multi-touch pointer tracking for smooth pan + pinch-to-zoom
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const pinchStartRef = useRef<{
    dist: number;
    zoom: number;
    midX: number;
    midY: number;
    panX: number;
    panY: number;
  } | null>(null);

  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(() =>
    getInitialCollapsedKeys(window.innerWidth)
  );
  const [highlightMode, setHighlightMode] = useState<HighlightMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilterPopover, setShowFilterPopover] = useState(false);
  const [showMorePopover, setShowMorePopover] = useState(false);
  const [showLegendPopover, setShowLegendPopover] = useState(false);
  const [minimapDismissed, setMinimapDismissed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const layoutMode = getLayoutMode(viewport.width);
  const metrics = getLayoutMetrics(layoutMode);
  const isMobile = layoutMode === 'mobile';
  const isDesktop = layoutMode === 'desktop';

  const prevModeRef = useRef(layoutMode);
  const hasFittedInitiallyRef = useRef(false);

  const layout = useMemo(
    () => buildBottomUpLayout(tree, collapsedKeys, layoutMode),
    [tree, collapsedKeys, layoutMode]
  );

  const tier = getZoomTier(zoom);

  useEffect(() => {
    if (tier !== 'detail' && minimapDismissed) {
      setMinimapDismissed(false);
    }
  }, [tier, minimapDismissed]);

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setViewport({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const fitTreeToViewport = useCallback(
    (targetLayout = layout) => {
      const padX = isMobile ? 18 : 56;
      const padY = isMobile ? 76 : 92;
      const availW = Math.max(240, viewport.width - padX * 2);
      const availH = Math.max(220, viewport.height - padY * 2);

      const scaleX = availW / targetLayout.width;
      const scaleY = availH / targetLayout.height;
      const maxFit = isMobile ? 0.95 : 1.05;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(maxFit, Math.min(scaleX, scaleY)));

      const nextPanX = (viewport.width - targetLayout.width * nextZoom) / 2;
      const nextPanY = (viewport.height - targetLayout.height * nextZoom) / 2 - (isMobile ? 20 : 14);

      setZoom(nextZoom);
      setPan({ x: nextPanX, y: nextPanY });
    },
    [isMobile, layout, viewport.height, viewport.width]
  );

  const centerOnRoot = useCallback(() => {
    if (!layout.rootNode) return;
    const targetZoom = Math.max(zoom, isMobile ? 0.85 : 0.92);
    const rootCenterX = layout.rootNode.x + layout.rootNode.width / 2;
    const rootCenterY = layout.rootNode.y + layout.rootNode.height / 2;
    setZoom(targetZoom);
    setPan({
      x: viewport.width / 2 - rootCenterX * targetZoom,
      y: viewport.height * 0.7 - rootCenterY * targetZoom,
    });
  }, [isMobile, layout.rootNode, viewport.height, viewport.width, zoom]);

  // Fit on initial load
  useEffect(() => {
    if (!hasFittedInitiallyRef.current && layout.nodes.length > 0) {
      hasFittedInitiallyRef.current = true;
      fitTreeToViewport(layout);
    }
  }, [layout, fitTreeToViewport]);

  // Refit cleanly when crossing responsive breakpoints (mobile <-> tablet <-> desktop)
  useEffect(() => {
    if (prevModeRef.current !== layoutMode) {
      prevModeRef.current = layoutMode;
      fitTreeToViewport(layout);
    }
  }, [layoutMode, layout, fitTreeToViewport]);

  const zoomAtPoint = useCallback(
    (nextZoomRaw: number, clientX: number, clientY: number) => {
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoomRaw));
      const rect = containerRef.current?.getBoundingClientRect();
      const localX = rect ? clientX - rect.left : clientX;
      const localY = rect ? clientY - rect.top : clientY;
      setPan((prevPan) => {
        const worldX = (localX - prevPan.x) / zoom;
        const worldY = (localY - prevPan.y) / zoom;
        return {
          x: localX - worldX * nextZoom,
          y: localY - worldY * nextZoom,
        };
      });
      setZoom(nextZoom);
    },
    [zoom]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Normalize wheel delta across trackpads (pixels) and stepped mouse wheels (lines)
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 16;
      else if (e.deltaMode === 2) delta *= 100;

      // Clamp momentum spikes and apply gentle exponential zoom sensitivity
      const clamped = Math.max(-80, Math.min(80, delta));
      const sensitivity = e.ctrlKey ? 0.0055 : 0.0022;
      const factor = Math.exp(-clamped * sensitivity);
      zoomAtPoint(zoom * factor, e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });

    // Prevent Safari macOS/iOS trackpad pinch from browser-zooming the whole page
    const preventSafariGesture = (e: Event) => {
      e.preventDefault();
    };
    el.addEventListener('gesturestart', preventSafariGesture, { passive: false });
    el.addEventListener('gesturechange', preventSafariGesture, { passive: false });
    el.addEventListener('gestureend', preventSafariGesture, { passive: false });

    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('gesturestart', preventSafariGesture);
      el.removeEventListener('gesturechange', preventSafariGesture);
      el.removeEventListener('gestureend', preventSafariGesture);
    };
  }, [zoom, zoomAtPoint]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const rawTarget = e.target;
    const targetEl =
      rawTarget instanceof Element ? rawTarget : (rawTarget as Node | null)?.parentElement;
    if (targetEl?.closest('[data-interactive="true"], button, a, input, select, textarea')) {
      return;
    }

    // Close open floating popovers when tapping canvas
    setShowFilterPopover(false);
    setShowMorePopover(false);
    setShowLegendPopover(false);

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);

    if (activePointersRef.current.size === 1) {
      setIsDragging(true);
      pinchStartRef.current = null;
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
    } else if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      dragStartRef.current = null;
      pinchStartRef.current = {
        dist: Math.max(dist, 1),
        zoom,
        midX,
        midY,
        panX: pan.x,
        panY: pan.y,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const currentDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const currentMidX = (pts[0].x + pts[1].x) / 2;
      const currentMidY = (pts[0].y + pts[1].y) / 2;

      const start = pinchStartRef.current;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, start.zoom * (currentDist / start.dist)));
      const worldX = (start.midX - start.panX) / start.zoom;
      const worldY = (start.midY - start.panY) / start.zoom;

      setZoom(nextZoom);
      setPan({
        x: currentMidX - worldX * nextZoom,
        y: currentMidY - worldY * nextZoom,
      });
      return;
    }

    if (activePointersRef.current.size === 1 && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setPan({
        x: dragStartRef.current.panX + dx,
        y: dragStartRef.current.panY + dy,
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if not captured
    }

    if (activePointersRef.current.size === 0) {
      setIsDragging(false);
      dragStartRef.current = null;
      pinchStartRef.current = null;
    } else if (activePointersRef.current.size === 1) {
      // Transition cleanly from pinch back to single-finger drag
      const [remaining] = Array.from(activePointersRef.current.values());
      pinchStartRef.current = null;
      dragStartRef.current = {
        x: remaining.x,
        y: remaining.y,
        panX: pan.x,
        panY: pan.y,
      };
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomAtPoint(zoom * 1.15, viewport.width / 2, viewport.height / 2);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomAtPoint(zoom * 0.87, viewport.width / 2, viewport.height / 2);
      } else if (e.key === '0') {
        e.preventDefault();
        fitTreeToViewport();
      } else if (e.key === 'Home') {
        e.preventDefault();
        centerOnRoot();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [centerOnRoot, fitTreeToViewport, viewport.height, viewport.width, zoom, zoomAtPoint]);

  const toggleExpandNode = (nodeKey: string) => {
    setCollapsedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(nodeKey)) next.delete(nodeKey);
      else next.add(nodeKey);
      return next;
    });
  };

  const handleCollapseAll = () => {
    const keys = new Set<string>();
    for (const node of layout.nodes) {
      if (node.generation >= 1 && node.hasParents) {
        keys.add(node.nodeKey);
      }
    }
    setCollapsedKeys(keys);
  };

  const handleExpandAll = () => {
    setCollapsedKeys(new Set());
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleSelectCard = (node: LayoutNode) => {
    onSelectPerson(node.personId);
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const isNodeHighlighted = (node: LayoutNode): boolean => {
    if (normalizedSearch) {
      const haystack = `${node.person.firstName} ${node.person.lastName} ${node.person.secondLastName || ''} ${node.person.birthPlace || ''}`.toLowerCase();
      return haystack.includes(normalizedSearch);
    }
    if (highlightMode === 'all') return true;
    if (highlightMode === 'paternal') return node.branch === 'paternal' || node.branch === 'root';
    if (highlightMode === 'maternal') return node.branch === 'maternal' || node.branch === 'root';
    if (highlightMode === 'proposed') return node.person.status === 'proposed';
    return true;
  };

  const macroCallouts = useMemo(() => {
    if (tier !== 'macro' || !layout.rootNode) return [];
    const callouts: Array<{ id: string; label: string; x: number; y: number; tone: 'gold' | 'sage' }> = [];
    callouts.push({
      id: 'root',
      label: `Persona inicial · ${getFullName(layout.rootNode.person)}`,
      x: layout.rootNode.x + layout.rootNode.width / 2,
      y: layout.rootNode.y + layout.rootNode.height + 28,
      tone: 'gold',
    });

    const paternalNodes = layout.nodes.filter((n) => n.branch === 'paternal');
    if (paternalNodes.length > 0) {
      const minX = Math.min(...paternalNodes.map((n) => n.x));
      const maxX = Math.max(...paternalNodes.map((n) => n.x + n.width));
      const minY = Math.min(...paternalNodes.map((n) => n.y));
      const father = paternalNodes.find((n) => n.generation === 1);
      callouts.push({
        id: 'paternal',
        label: `Rama paterna${father ? ` · ${father.person.lastName.split(' ')[0]}` : ''}`,
        x: (minX + maxX) / 2,
        y: minY - 46,
        tone: 'sage',
      });
    }

    const maternalNodes = layout.nodes.filter((n) => n.branch === 'maternal');
    if (maternalNodes.length > 0) {
      const minX = Math.min(...maternalNodes.map((n) => n.x));
      const maxX = Math.max(...maternalNodes.map((n) => n.x + n.width));
      const minY = Math.min(...maternalNodes.map((n) => n.y));
      const mother = maternalNodes.find((n) => n.generation === 1);
      callouts.push({
        id: 'maternal',
        label: `Rama materna${mother ? ` · ${mother.person.lastName.split(' ')[0]}` : ''}`,
        x: (minX + maxX) / 2,
        y: minY - 46,
        tone: 'sage',
      });
    }

    return callouts;
  }, [layout.nodes, layout.rootNode, tier]);

  const anyFilterActive = highlightMode !== 'all' || normalizedSearch.length > 0;
  const useCompactGenLabels = isMobile || tier === 'surname';

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative w-full h-full overflow-hidden canvas-dot-grid touch-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Subtle heritage radial glow / aged parchment vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'var(--bg-vignette)' }}
      />

      {/* Transformed Tree World (2D transform without will-change-transform keeps text & vectors crisp at high zoom) */}
      <div
        style={{
          width: layout.width,
          height: layout.height,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
        className="absolute top-0 left-0"
      >
        {/* Generation Row Labels (left column, bottom-to-top) */}
        {tier !== 'macro' &&
          layout.rows.map((row) => (
            <div
              key={row.generation}
              style={{
                left: isMobile ? 12 : 32,
                top: row.y,
                width: metrics.labelGutter - 8,
                height: row.height,
              }}
              className="absolute flex items-center pointer-events-none select-none"
            >
              <div className="flex items-center gap-2 border-l-2 border-[var(--border-default)] pl-2.5">
                {useCompactGenLabels ? (
                  <span className="text-[14px] font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                    {row.shortLabel}
                  </span>
                ) : (
                  <>
                    <span className="text-[16px] font-semibold tracking-wider text-[var(--text-accent)]">
                      {row.numberLabel}
                    </span>
                    <span className="text-[var(--border-default)]">|</span>
                    <span className="text-[14px] font-medium tracking-[0.15em] text-[var(--text-muted)] uppercase">
                      {row.fullLabel}
                    </span>
                  </>
                )}
              </div>
            </div>
          ))}

        {/* Bottom-to-Top SVG Connectors & Spouse Union Bars */}
        <svg
          width={layout.width}
          height={layout.height}
          className="absolute inset-0 pointer-events-none overflow-visible"
        >
          {/* Subtle vertical dashed divider before the Unlinked People zone */}
          {layout.unlinkedZone && (
            <line
              x1={layout.unlinkedZone.dividerX}
              y1={layout.unlinkedZone.y}
              x2={layout.unlinkedZone.dividerX}
              y2={Math.max(
                layout.height - metrics.canvasPadding,
                layout.unlinkedZone.y + layout.unlinkedZone.height
              )}
              stroke="var(--border-default)"
              strokeWidth={1.5}
              strokeDasharray="6 6"
              opacity={0.55}
            />
          )}

          {/* Parent-Child Orthogonal Connectors */}
          {layout.edges.map((edge) => {
            const isHighlightedEdge =
              highlightMode === 'all' ||
              (highlightMode === 'paternal' && edge.branch === 'paternal') ||
              (highlightMode === 'maternal' && edge.branch === 'maternal') ||
              (highlightMode === 'proposed' && edge.proposed);
            const pathD = buildOrthogonalUpPath(edge);

            return (
              <g key={edge.id} className="group">
                <path
                  d={pathD}
                  fill="none"
                  stroke={edge.proposed ? 'var(--edge-proposed)' : 'var(--edge-confirmed)'}
                  strokeWidth={edge.proposed ? 2.1 : 1.8}
                  strokeDasharray={edge.proposed ? '6 5' : undefined}
                  strokeLinecap="round"
                  opacity={isHighlightedEdge ? 0.92 : 0.22}
                  className="transition-opacity group-hover:opacity-100"
                />
                <path
                  d={pathD}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                  data-interactive="true"
                  className="cursor-pointer pointer-events-auto"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleEdgeProposed(edge);
                  }}
                >
                  <title>
                    {edge.linkProposed
                      ? 'Relación provisional · clic para confirmar'
                      : 'Relación confirmada · clic para marcar como provisional'}
                  </title>
                </path>
              </g>
            );
          })}

          {/* Spouse / Marriage Union Connectors */}
          {layout.spouseEdges.map((se) => {
            const isHighlightedEdge =
              highlightMode === 'all' ||
              (highlightMode === 'paternal' && (se.branch === 'paternal' || se.branch === 'root')) ||
              (highlightMode === 'maternal' && (se.branch === 'maternal' || se.branch === 'root')) ||
              (highlightMode === 'proposed' && se.proposed);
            const pathD = buildSpouseEdgePath(se);

            return (
              <g key={se.id} opacity={isHighlightedEdge ? 0.95 : 0.22} className="group">
                <path
                  d={pathD}
                  fill="none"
                  stroke={se.proposed ? 'var(--edge-proposed)' : 'var(--text-accent-soft)'}
                  strokeWidth={2.2}
                  strokeDasharray={se.proposed ? '5 4' : undefined}
                  strokeLinecap="round"
                />
                <circle
                  cx={se.unionX}
                  cy={se.unionY}
                  r={4.2}
                  fill="var(--bg-canvas)"
                  stroke={se.proposed ? 'var(--edge-proposed)' : 'var(--text-accent)'}
                  strokeWidth={2}
                />
                <path
                  d={pathD}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                  data-interactive="true"
                  className="cursor-pointer pointer-events-auto"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSpouseProposed(se);
                  }}
                >
                  <title>
                    {se.linkProposed
                      ? 'Matrimonio provisional · clic para confirmar'
                      : 'Matrimonio confirmado · clic para marcar como provisional'}
                  </title>
                </path>
                <circle
                  cx={se.unionX}
                  cy={se.unionY}
                  r={12}
                  fill="transparent"
                  data-interactive="true"
                  className="cursor-pointer pointer-events-auto"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSpouseProposed(se);
                  }}
                >
                  <title>
                    {se.linkProposed
                      ? 'Matrimonio provisional · clic para confirmar'
                      : 'Matrimonio confirmado · clic para marcar como provisional'}
                  </title>
                </circle>
              </g>
            );
          })}
        </svg>

        {/* Right-Side Unlinked People Section Header */}
        {layout.unlinkedZone && tier !== 'macro' && (
          <div
            style={{
              left: layout.unlinkedZone.x,
              top: layout.unlinkedZone.y,
              width: layout.unlinkedZone.width,
            }}
            className="absolute pointer-events-none select-none flex items-center justify-between border-b border-dashed border-[var(--border-default)] pb-2"
          >
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold tracking-[0.16em] text-[var(--text-accent)] uppercase">
                Sin vínculos
              </span>
              <span className="rounded-full bg-[var(--bg-badge)] border border-[var(--border-default)] px-2 py-0.5 text-[12px] font-semibold text-[var(--text-muted)]">
                {layout.unlinkedZone.count}
              </span>
            </div>
          </div>
        )}

        {/* Person Cards */}
        {layout.nodes.map((node) => (
          <PersonCard
            key={node.nodeKey}
            node={node}
            tier={tier}
            layoutMode={layoutMode}
            isSelected={selectedPersonId === node.personId}
            isDimmed={anyFilterActive && !isNodeHighlighted(node)}
            onSelect={handleSelectCard}
            onToggleExpand={toggleExpandNode}
            onQuickAddParent={onQuickAddParent}
          />
        ))}

        {/* Floating Macro Branch Callout Pills */}
        {tier === 'macro' &&
          macroCallouts.map((callout) => (
            <div
              key={callout.id}
              style={{
                left: callout.x,
                top: callout.y,
                transform: `translate(-50%, -50%) scale(${1 / zoom})`,
              }}
              className={`absolute pointer-events-none whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium shadow-lg border backdrop-blur-sm ${
                callout.tone === 'gold'
                  ? 'bg-[var(--bg-card-root)] border-[var(--border-root)] text-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface-alpha)] border-[var(--border-default)] text-[var(--text-secondary)]'
              }`}
            >
              {callout.label}
            </div>
          ))}
      </div>

      {/* BOTTOM CONTROLS BAR (centered within max-w 1200px with side margins) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 sm:bottom-4 z-30">
        <div className="max-w-[1200px] mx-auto px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 xl:grid xl:grid-cols-[1fr_auto_1fr] xl:items-center">
          {/* LEFT: Full Legend Pill on Desktop; Compact 48x48 '?' Button on Mobile/Tablet */}
          <div className="pointer-events-auto justify-self-start">
            {isDesktop ? (
              <div className="flex items-center gap-3.5 rounded-full bg-[var(--bg-surface-alpha)] border border-[var(--border-default)] px-5 py-2.5 text-sm font-medium text-[var(--text-muted)] shadow-lg backdrop-blur-md select-none heritage-panel whitespace-nowrap">
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block w-5 h-[2.5px] bg-[var(--edge-confirmed)]" />
                  Confirmado
                </span>
                <span className="text-[var(--border-default)]">·</span>
                <span className="inline-flex items-center gap-2 text-[var(--text-proposed)]">
                  <span className="inline-block w-5 border-t-2 border-dashed border-[var(--edge-proposed)]" />
                  Propuesta
                </span>
                <span className="text-[var(--border-default)]">·</span>
                <span className="text-[var(--text-accent)]">Nivel: {TIER_LABELS[tier]}</span>
              </div>
            ) : (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="relative"
              >
                <button
                  type="button"
                  aria-label="Leyenda y gestos"
                  onClick={() => {
                    setShowLegendPopover((v) => !v);
                    setShowFilterPopover(false);
                    setShowMorePopover(false);
                  }}
                  className={`h-12 w-12 rounded-xl flex items-center justify-center border shadow-xl backdrop-blur-md transition-colors ${
                    showLegendPopover
                      ? 'bg-[var(--bg-pill-hover)] border-[var(--text-accent)] text-[var(--text-accent)]'
                      : 'bg-[var(--bg-surface-alpha)] border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <HelpCircle className="w-5.5 h-5.5" />
                </button>

                {showLegendPopover && (
                  <div className="absolute bottom-15 left-0 w-80 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] p-4 shadow-2xl space-y-3 text-base heritage-panel">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Leyenda
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowLegendPopover(false)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="space-y-2 text-[var(--text-secondary)]">
                      <div className="flex items-center gap-3">
                        <span className="inline-block w-6 h-[2.5px] bg-[var(--edge-confirmed)]" />
                        <span>Filiación confirmada</span>
                      </div>
                      <div className="flex items-center gap-3 text-[var(--text-proposed)]">
                        <span className="inline-block w-6 border-t-2 border-dashed border-[var(--edge-proposed)]" />
                        <span>Vínculo propuesto (sin confirmar)</span>
                      </div>
                      <div className="text-sm text-[var(--text-accent)] pt-1">
                        Nivel actual: <strong>{TIER_LABELS[tier]}</strong> ({Math.round(zoom * 100)}%)
                      </div>
                    </div>
                    <p className="text-sm text-[var(--text-muted)] border-t border-[var(--border-subtle)] pt-2.5 leading-relaxed">
                      Arrastra para moverte. Pellizca con dos dedos o usa los botones para acercar y cambiar el detalle de las tarjetas.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* CENTER: FLOATING PILL TOOLBAR */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className={`pointer-events-auto justify-self-center flex items-center rounded-full bg-[var(--bg-surface-alpha)] border border-[var(--border-default)] shadow-2xl backdrop-blur-md heritage-panel ${
              isMobile ? 'gap-0.5 px-2 py-1.5' : 'gap-1.5 px-3 py-2'
            }`}
          >
        <button
          type="button"
          onClick={() => zoomAtPoint(zoom * 0.89, viewport.width / 2, viewport.height / 2)}
          title="Alejar (-)"
          aria-label="Alejar"
          className="h-11 w-11 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)] transition-colors"
        >
          <Minus className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => zoomAtPoint(1, viewport.width / 2, viewport.height / 2)}
          title="Restablecer zoom al 100%"
          className="min-w-[58px] h-11 px-2.5 rounded-full text-[15px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-pill-hover)] transition-colors tabular-nums"
        >
          {Math.round(zoom * 100)}%
        </button>

        <button
          type="button"
          onClick={() => zoomAtPoint(zoom * 1.12, viewport.width / 2, viewport.height / 2)}
          title="Acercar (+)"
          aria-label="Acercar"
          className="h-11 w-11 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)] transition-colors"
        >
          <Plus className="w-5 h-5" />
        </button>

        <div className="w-px h-6 bg-[var(--border-subtle)] mx-0.5 sm:mx-1" />

        <button
          type="button"
          onClick={() => fitTreeToViewport()}
          title="Ajustar árbol a pantalla (0)"
          aria-label="Ajustar árbol"
          className={`${
            isMobile ? 'h-11 w-11 justify-center' : 'h-11 px-4 gap-2'
          } rounded-full flex items-center text-[15px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)] transition-colors`}
        >
          <Scan className="w-5 h-5" />
          {isDesktop && <span>Ajustar</span>}
        </button>

        {!isMobile && (
          <button
            type="button"
            onClick={centerOnRoot}
            title="Centrar en persona inicial (Inicio)"
            aria-label="Centrar en persona inicial"
            className="h-11 w-11 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-accent)] transition-colors"
          >
            <Crosshair className="w-5 h-5" />
          </button>
        )}

        {isDesktop && (
          <button
            type="button"
            onClick={collapsedKeys.size > 0 ? handleExpandAll : handleCollapseAll}
            title={collapsedKeys.size > 0 ? 'Expandir todas las ramas' : 'Contraer ramas superiores'}
            className="h-11 w-11 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)] transition-colors"
          >
            {collapsedKeys.size > 0 ? (
              <ChevronsUpDown className="w-5 h-5" />
            ) : (
              <ChevronsDownUp className="w-5 h-5" />
            )}
          </button>
        )}

        {isDesktop && <div className="w-px h-6 bg-[var(--border-subtle)] mx-1" />}

        {/* Highlight & Search Popover Trigger */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowFilterPopover((v) => !v);
              setShowMorePopover(false);
              setShowLegendPopover(false);
            }}
            title="Buscar y resaltar ramas"
            aria-label="Resaltar ramas"
            className={`${
              isMobile ? 'h-11 w-11 justify-center' : 'h-11 px-4 gap-2'
            } rounded-full flex items-center text-[15px] font-medium transition-colors ${
              anyFilterActive || showFilterPopover
                ? 'bg-[var(--bg-card-root)] text-[var(--text-accent)] border border-[var(--border-root)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Filter className="w-5 h-5" />
            {isDesktop && <span>Resaltar</span>}
          </button>

          {showFilterPopover && (
            <div className="absolute bottom-15 left-1/2 -translate-x-1/2 w-80 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] p-4 shadow-2xl heritage-panel">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                  Resaltar ({Object.keys(tree.people).length} perfiles)
                </span>
                <button
                  type="button"
                  onClick={() => setShowFilterPopover(false)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="relative mb-3">
                <Search className="w-4.5 h-4.5 text-[var(--text-faint)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar por nombre o lugar..."
                  className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-input)] pl-10 pr-3 py-2.5 text-[15px] text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['all', 'Todas las ramas'],
                    ['paternal', 'Rama paterna'],
                    ['maternal', 'Rama materna'],
                    ['proposed', 'Propuestas'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setHighlightMode(mode)}
                    className={`rounded-xl px-3 py-2.5 text-sm text-left transition-colors ${
                      highlightMode === mode
                        ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-semibold'
                        : 'bg-[var(--bg-badge)] text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Desktop-only direct buttons */}
        {isDesktop ? (
          <>
            <button
              type="button"
              onClick={onOpenNewPersonModal}
              title="Añadir nueva persona al árbol"
              className="h-11 px-5 rounded-full flex items-center gap-2 text-[15px] font-semibold bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] hover:bg-[var(--btn-primary-hover)] transition-colors"
            >
              <UserPlus className="w-4.5 h-4.5" />
              <span>Añadir</span>
            </button>

            <a
              href="/api/export"
              download="marzoa-lopez-de-pablo-backup.json"
              title="Descargar copia de seguridad JSON"
              className="h-11 w-11 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Download className="w-5 h-5" />
            </a>

            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              title="Importar copia de seguridad JSON"
              aria-label="Importar copia de seguridad JSON"
              className="h-11 w-11 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Upload className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              title="Pantalla completa"
              className="h-11 w-11 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)] transition-colors"
            >
              {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            </button>
          </>
        ) : (
          <div className="relative">
            <button
              type="button"
              aria-label="Más controles"
              onClick={() => {
                setShowMorePopover((v) => !v);
                setShowFilterPopover(false);
                setShowLegendPopover(false);
              }}
              className={`h-11 w-11 rounded-full flex items-center justify-center transition-colors ${
                showMorePopover
                  ? 'bg-[var(--bg-pill-hover)] text-[var(--text-accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Ellipsis className="w-5.5 h-5.5" />
            </button>

            {showMorePopover && (
              <div className="absolute bottom-15 right-0 w-68 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] p-2.5 shadow-2xl space-y-1 text-[15px] heritage-panel">
                {isMobile && (
                  <button
                    type="button"
                    onClick={() => {
                      centerOnRoot();
                      setShowMorePopover(false);
                    }}
                    className="w-full rounded-xl px-3.5 py-3 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] flex items-center gap-3"
                  >
                    <Crosshair className="w-5 h-5 text-[var(--text-accent)]" />
                    Centrar persona inicial
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (collapsedKeys.size > 0) handleExpandAll();
                    else handleCollapseAll();
                    setShowMorePopover(false);
                  }}
                  className="w-full rounded-xl px-3.5 py-3 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] flex items-center gap-3"
                >
                  {collapsedKeys.size > 0 ? (
                    <>
                      <ChevronsUpDown className="w-5 h-5 text-[var(--text-accent)]" />
                      Abrir toda la ascendencia
                    </>
                  ) : (
                    <>
                      <ChevronsDownUp className="w-5 h-5 text-[var(--text-muted)]" />
                      Contraer ramas superiores
                    </>
                  )}
                </button>

                <a
                  href="/api/export"
                  download="marzoa-lopez-de-pablo-backup.json"
                  onClick={() => setShowMorePopover(false)}
                  className="w-full rounded-xl px-3.5 py-3 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] flex items-center gap-3"
                >
                  <Download className="w-5 h-5 text-[var(--text-muted)]" />
                  Exportar copia JSON
                </a>

                <button
                  type="button"
                  onClick={() => {
                    setShowMorePopover(false);
                    importInputRef.current?.click();
                  }}
                  className="w-full rounded-xl px-3.5 py-3 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] flex items-center gap-3"
                >
                  <Upload className="w-5 h-5 text-[var(--text-muted)]" />
                  Importar copia JSON
                </button>

                <button
                  type="button"
                  onClick={() => {
                    toggleFullscreen();
                    setShowMorePopover(false);
                  }}
                  className="w-full rounded-xl px-3.5 py-3 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] flex items-center gap-3"
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="w-5 h-5 text-[var(--text-muted)]" />
                      Salir de pantalla completa
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-5 h-5 text-[var(--text-muted)]" />
                      Pantalla completa
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

          {/* RIGHT: PRIMARY ACTION BUTTON ON MOBILE & TABLET (spacer on desktop) */}
          <div className="pointer-events-auto justify-self-end">
            {!isDesktop && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onOpenNewPersonModal}
                aria-label="Añadir persona al árbol"
                title="Añadir persona"
                className="h-12 w-12 rounded-xl bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] shadow-xl flex items-center justify-center transition-colors"
              >
                <UserPlus className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Hidden file input for JSON backup import */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onRequestImportFile(file);
          }
          e.target.value = '';
        }}
      />

      {/* Auto-appearing Interactive Minimap on Close Zoom-In (Hidden on Mobile, shown on Tablet & Desktop) */}
      {!isMobile && tier === 'detail' && !minimapDismissed && (
        <Minimap
          layout={layout}
          pan={pan}
          zoom={zoom}
          viewport={viewport}
          selectedPersonId={selectedPersonId}
          positionClass={isDesktop ? 'bottom-4 right-4' : 'bottom-16 right-3'}
          onNavigate={(worldX, worldY) => {
            setPan({
              x: viewport.width / 2 - worldX * zoom,
              y: viewport.height / 2 - worldY * zoom,
            });
          }}
          onClose={() => setMinimapDismissed(true)}
        />
      )}
    </div>
  );
}
