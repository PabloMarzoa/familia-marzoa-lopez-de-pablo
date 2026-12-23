import { X } from 'lucide-react';
import type { TreeLayoutResult } from '../utils/treeLayout';

interface MinimapProps {
  layout: TreeLayoutResult;
  pan: { x: number; y: number };
  zoom: number;
  viewport: { width: number; height: number };
  selectedPersonId: string | null;
  positionClass?: string;
  onNavigate: (worldX: number, worldY: number) => void;
  onClose: () => void;
}

export function Minimap({
  layout,
  pan,
  zoom,
  viewport,
  selectedPersonId,
  positionClass = 'bottom-4 right-4',
  onNavigate,
  onClose,
}: MinimapProps) {
  const MAP_W = 200;
  const MAP_H = 128;

  const scale = Math.min(MAP_W / layout.width, MAP_H / layout.height);
  const offsetX = (MAP_W - layout.width * scale) / 2;
  const offsetY = (MAP_H - layout.height * scale) / 2;

  const viewWorldX = -pan.x / zoom;
  const viewWorldY = -pan.y / zoom;
  const viewWorldW = viewport.width / zoom;
  const viewWorldH = viewport.height / zoom;

  const rectX = offsetX + viewWorldX * scale;
  const rectY = offsetY + viewWorldY * scale;
  const rectW = viewWorldW * scale;
  const rectH = viewWorldH * scale;

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const bounds = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - bounds.left;
    const clickY = e.clientY - bounds.top;
    const worldX = (clickX - offsetX) / scale;
    const worldY = (clickY - offsetY) / scale;
    onNavigate(worldX, worldY);
  };

  return (
    <div
      className={`fixed ${positionClass} z-30 rounded-xl bg-[var(--bg-surface-alpha)] border border-[var(--border-default)] shadow-2xl backdrop-blur-md p-2 heritage-panel`}
    >
      <div className="flex items-center justify-between px-1 pb-1.5 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
        <span>Minimapa</span>
        <button
          type="button"
          onClick={onClose}
          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 rounded"
          aria-label="Cerrar minimapa"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <svg
        width={MAP_W}
        height={MAP_H}
        onClick={handleClick}
        className="block rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] cursor-crosshair"
      >
        {layout.edges.map((edge) => (
          <line
            key={edge.id}
            x1={offsetX + edge.fromX * scale}
            y1={offsetY + edge.fromY * scale}
            x2={offsetX + edge.toX * scale}
            y2={offsetY + edge.toY * scale}
            stroke={edge.proposed ? 'var(--edge-proposed)' : 'var(--edge-confirmed)'}
            strokeWidth={0.9}
            strokeDasharray={edge.proposed ? '2 2' : undefined}
          />
        ))}
        {layout.spouseEdges.map((se) => (
          <line
            key={se.id}
            x1={offsetX + se.leftX * scale}
            y1={offsetY + se.y * scale}
            x2={offsetX + se.rightX * scale}
            y2={offsetY + se.y * scale}
            stroke="var(--text-accent-soft)"
            strokeWidth={1.1}
          />
        ))}
        {layout.nodes.map((node) => {
          const isSelected = node.personId === selectedPersonId;
          const fill = isSelected
            ? 'var(--border-selected)'
            : node.person.cardColor
              ? `var(--card-${node.person.cardColor}-macro-bg)`
              : node.branch === 'unlinked'
                ? 'var(--text-faint)'
                : node.branch === 'root' && node.generation === 0
                  ? 'var(--macro-root-bg)'
                  : node.person.status === 'proposed'
                    ? 'var(--edge-proposed)'
                    : 'var(--edge-confirmed)';
          return (
            <rect
              key={node.nodeKey}
              x={offsetX + node.x * scale}
              y={offsetY + node.y * scale}
              width={Math.max(4, node.width * scale)}
              height={Math.max(3, node.height * scale)}
              rx={1.5}
              fill={fill}
            />
          );
        })}
        <rect
          x={rectX}
          y={rectY}
          width={Math.max(8, rectW)}
          height={Math.max(8, rectH)}
          fill="rgba(166, 128, 68, 0.14)"
          stroke="var(--text-accent)"
          strokeWidth={1.3}
          rx={2}
        />
      </svg>
    </div>
  );
}
