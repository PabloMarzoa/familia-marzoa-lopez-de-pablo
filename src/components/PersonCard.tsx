import { FileText, Infinity as InfinityIcon, MapPin, Minus, Plus, StickyNote } from 'lucide-react';
import type { LayoutMode, LayoutNode, ZoomTier } from '../utils/treeLayout';
import {
  extractYear,
  formatFullLifespan,
  getFullName,
  getInitials,
  splitSurnames,
} from '../utils/treeLayout';
import { PersonAvatar } from './PersonAvatar';
import { PersonFullName } from './PersonFullName';
import { TombstoneIcon } from './TombstoneIcon';

interface PersonCardProps {
  node: LayoutNode;
  tier: ZoomTier;
  layoutMode: LayoutMode;
  isSelected: boolean;
  isDimmed: boolean;
  onSelect: (node: LayoutNode, clientX: number) => void;
  onToggleExpand: (nodeKey: string) => void;
  onQuickAddParent: (personId: string) => void;
}

export function PersonCard({
  node,
  tier,
  layoutMode,
  isSelected,
  isDimmed,
  onSelect,
  onToggleExpand,
  onQuickAddParent,
}: PersonCardProps) {
  const { person, generation, branch, isCollapsed, hasParents, hasProposedParent, isCommonAncestor } =
    node;
  const isRoot = branch === 'root' && generation === 0 && Boolean(node.isRootPerson);
  const isUnlinked = branch === 'unlinked';
  const isProposed = person.status === 'proposed';
  const isCompactPortrait = layoutMode !== 'desktop';
  const fullName = getFullName(person);
  const [firstSurname, secondSurname] = splitSurnames(person);
  const initials = getInitials(person);
  const birthDisplay = extractYear(person.birthDate);
  const deathDisplay = extractYear(person.deathDate);
  const fullLifespan = formatFullLifespan(person);
  const birthPlace = (person.birthPlace || '').trim();
  const deathPlace = (person.deathPlace || '').trim();
  const hasDeathDate = Boolean((person.deathDate || '').trim());
  const showDeathPlaceRow = Boolean(deathPlace || hasDeathDate);
  const notesCount = person.notes.length;
  const docsCount = person.documents.length;

  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    onSelect(node, e.clientX);
  };

  const handleTopButtonClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (hasParents) {
      onToggleExpand(node.nodeKey);
    } else {
      onQuickAddParent(person.id);
    }
  };

  // Tier 1: Macro Overview (<= 35% zoom) -> solid color-coded blocks with initials
  if (tier === 'macro') {
    const customColor = person.cardColor || null;
    const macroStyle: React.CSSProperties = {
      left: node.x,
      top: node.y,
      width: node.width,
      height: node.height,
      backgroundColor: customColor
        ? `var(--card-${customColor}-macro-bg)`
        : isRoot
          ? 'var(--macro-root-bg)'
          : isProposed
            ? 'var(--macro-proposed-bg)'
            : 'var(--macro-confirmed-bg)',
      borderColor: customColor
        ? `var(--card-${customColor}-macro-border)`
        : isRoot
          ? 'var(--macro-root-border)'
          : isProposed
            ? 'var(--macro-proposed-border)'
            : 'var(--macro-confirmed-border)',
    };

    return (
      <div
        role="button"
        tabIndex={0}
        data-interactive="true"
        aria-label={fullName}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={handleCardClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(node, window.innerWidth / 2);
          }
        }}
        style={macroStyle}
        className={`absolute rounded-[10px] border-2 transition-opacity duration-200 cursor-pointer select-none flex items-center justify-center ${
          isProposed ? 'border-dashed' : ''
        } ${isSelected ? 'ring-4 ring-[var(--border-selected)]/60' : ''} ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        }`}
      >
        <span
          className={`font-heritage font-semibold tracking-wider text-center leading-none ${
            isRoot ? 'text-[#18140d]/90' : 'text-[#f8f4ec]/95'
          } ${isCompactPortrait ? 'text-[36px]' : 'text-[44px]'}`}
        >
          {initials}
        </span>
      </div>
    );
  }

  const customColor = person.cardColor || null;
  const customCardInlineStyle: React.CSSProperties = customColor
    ? {
        backgroundColor: `var(--card-${customColor}-bg)`,
        borderColor: isSelected ? 'var(--border-selected)' : `var(--card-${customColor}-border)`,
      }
    : {};

  const baseCardStyle = isSelected
    ? 'bg-[var(--bg-card-selected)] border-2 border-[var(--border-selected)] heritage-card-root'
    : isRoot
      ? 'bg-[var(--bg-card-root)] border border-[var(--border-root)] heritage-card-root hover:border-[var(--text-accent)]'
      : isUnlinked
        ? 'bg-[var(--bg-card)]/90 border border-dashed border-[var(--border-default)] heritage-card hover:border-[var(--text-accent)]'
        : 'bg-[var(--bg-card)] border border-[var(--border-default)] heritage-card hover:border-[var(--border-hover)]';

  return (
    <div
      role="button"
      tabIndex={0}
      data-interactive="true"
      aria-label={`Ver perfil de ${fullName}`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(node, window.innerWidth / 2);
        }
      }}
      style={{
        left: node.x,
        top: node.y,
        width: node.width,
        height: node.height,
        ...customCardInlineStyle,
      }}
      className={`group absolute rounded-[10px] transition-all duration-150 cursor-pointer select-none flex items-center justify-center ${
        isCompactPortrait ? 'px-2.5 pt-4 pb-2.5' : 'px-3.5 pt-4 pb-3'
      } ${baseCardStyle} ${isProposed ? 'border-dashed' : ''} ${
        isDimmed ? 'opacity-25' : 'opacity-100'
      }`}
    >
      {/* Left amber accent bar for proposed/uncertain links */}
      {isProposed && (
        <span
          className="absolute left-0 top-2 bottom-2 w-[3.5px] rounded-r-full bg-[var(--edge-proposed)]"
          title="Vínculo propuesto (pendiente de confirmar)"
        />
      )}

      {/* Common ancestor badge */}
      {isCommonAncestor && (
        <span
          className="absolute top-1.5 right-2 text-[var(--text-accent)]"
          title="Antepasado común en múltiples ramas"
        >
          <InfinityIcon className="w-3.5 h-3.5" />
        </span>
      )}

      {/* Top-edge expand/collapse or quick-add-parent button */}
      <button
        type="button"
        onClick={handleTopButtonClick}
        title={
          hasParents
            ? isCollapsed
              ? 'Expandir padres hacia arriba'
              : 'Contraer rama superior'
            : 'Añadir progenitor'
        }
        className={`absolute -top-4 left-1/2 -translate-x-1/2 rounded-full flex items-center justify-center transition-all text-[var(--text-primary)] z-10 ${
          isCompactPortrait ? 'h-8 w-8' : 'h-7 w-7'
        } ${
          hasParents
            ? hasProposedParent && isCollapsed
              ? 'bg-[var(--bg-surface)] border border-dashed border-[var(--edge-proposed)] hover:bg-[var(--bg-pill-hover)]'
              : 'bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--text-accent)] hover:text-[var(--text-accent)]'
            : 'bg-[var(--bg-surface)] border border-[var(--border-default)] opacity-0 group-hover:opacity-100 hover:border-[var(--text-accent)] hover:text-[var(--text-accent)]'
        }`}
      >
        {hasParents && !isCollapsed ? (
          <Minus className="w-4 h-4" />
        ) : (
          <Plus className="w-4 h-4" />
        )}
      </button>

      {/* Tier 2: Both Surnames stacked (1st surname top, 2nd surname below) */}
      {tier === 'surname' && (
        <div className="w-full text-center px-1">
          <div
            className={`font-heritage font-medium tracking-wide text-[var(--text-primary)] leading-tight truncate ${
              person.firstSurnameItalic ? 'italic' : ''
            } ${isCompactPortrait ? 'text-[18px]' : 'text-[21px]'}`}
          >
            {firstSurname}
          </div>
          {secondSurname && (
            <div
              className={`font-heritage font-normal tracking-wide text-[var(--text-secondary)] leading-tight truncate mt-0.5 ${
                person.secondSurnameItalic ? 'italic' : ''
              } ${isCompactPortrait ? 'text-[15.5px]' : 'text-[18px]'}`}
            >
              {secondSurname}
            </div>
          )}
        </div>
      )}

      {/* Tier 3: Full Name only */}
      {tier === 'name' && (
        <div className="w-full text-center px-1">
          <div
            className={`font-heritage leading-snug font-medium text-[var(--text-primary)] line-clamp-2 ${
              isCompactPortrait ? 'text-[15px]' : 'text-[18px]'
            }`}
          >
            <PersonFullName person={person} />
          </div>
        </div>
      )}

      {/* Tier 4 (Standard) & Tier 5 (Close-Up Detail) */}
      {(tier === 'standard' || tier === 'detail') && isCompactPortrait && (
        <div className="w-full flex flex-col items-center text-center min-w-0">
          <PersonAvatar person={person} size="card-sm" />
          <div className="font-heritage text-[15.5px] leading-tight font-medium text-[var(--text-primary)] line-clamp-2 mt-1.5 w-full">
            <PersonFullName person={person} />
          </div>
          <div
            title={fullLifespan || 'Nacimiento: Año'}
            className="text-[13px] text-[var(--text-muted)] mt-0.5 truncate w-full"
          >
            {birthDisplay ? (
              deathDisplay ? (
                `${birthDisplay} – ${deathDisplay}`
              ) : (
                `n. ${birthDisplay}`
              )
            ) : deathDisplay ? (
              <>
                <span className="text-[#d45555] font-medium">Año</span>
                {` – ${deathDisplay}`}
              </>
            ) : (
              <>
                {'n. '}
                <span className="text-[#d45555] font-medium">Año</span>
              </>
            )}
          </div>
          {tier === 'detail' && birthPlace && (
            <div
              title={`Nacimiento: ${birthPlace}`}
              className="flex items-center justify-center gap-1 text-[12px] text-[var(--text-faint)] mt-0.5 w-full"
            >
              <MapPin className="w-3.5 h-3.5 shrink-0 text-[var(--text-accent-soft)]" />
              <span className="truncate">{birthPlace}</span>
            </div>
          )}
          {tier === 'detail' && showDeathPlaceRow && (
            <div
              title={`Fallecimiento: ${deathPlace || 'Desconocido'}`}
              className="flex items-center justify-center gap-1 text-[12px] text-[var(--text-faint)] mt-0.5 w-full"
            >
              <TombstoneIcon className="w-3.5 h-3.5 shrink-0 text-[var(--text-accent-soft)]" />
              <span className={`truncate ${deathPlace ? '' : 'text-[#d45555] font-medium'}`}>
                {deathPlace || 'Desconocido'}
              </span>
            </div>
          )}
          {(notesCount > 0 || docsCount > 0) && (
            <div className="flex items-center justify-center gap-2.5 mt-1">
              {notesCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[12px] text-[var(--text-accent)]">
                  <StickyNote className="w-3.5 h-3.5" />
                  {notesCount}
                </span>
              )}
              {docsCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[12px] text-[var(--text-doc-badge)]">
                  <FileText className="w-3.5 h-3.5" />
                  {docsCount}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {(tier === 'standard' || tier === 'detail') && !isCompactPortrait && (
        <div className="w-full flex flex-col items-center text-center min-w-0">
          <PersonAvatar person={person} size="card-lg" />
          <div className="font-heritage text-[17.5px] leading-tight font-medium text-[var(--text-primary)] line-clamp-2 mt-2 w-full">
            <PersonFullName person={person} />
          </div>

          <div
            title={fullLifespan || 'Nacimiento: Año'}
            className="text-[13.5px] text-[var(--text-muted)] mt-0.5 truncate w-full"
          >
            {birthDisplay ? (
              deathDisplay ? (
                `${birthDisplay} – ${deathDisplay}`
              ) : (
                `n. ${birthDisplay}`
              )
            ) : deathDisplay ? (
              <>
                <span className="text-[#d45555] font-medium">Año</span>
                {` – ${deathDisplay}`}
              </>
            ) : (
              <>
                {'n. '}
                <span className="text-[#d45555] font-medium">Año</span>
              </>
            )}
          </div>

          {((tier === 'standard' && generation <= 1) || tier === 'detail') && birthPlace && (
            <div
              title={`Nacimiento: ${birthPlace}`}
              className="flex items-center justify-center gap-1 text-[12.5px] text-[var(--text-faint)] mt-1 w-full"
            >
              <MapPin className="w-3.5 h-3.5 shrink-0 text-[var(--text-accent-soft)]" />
              <span className="truncate">{birthPlace}</span>
            </div>
          )}

          {tier === 'detail' && showDeathPlaceRow && (
            <div
              title={`Fallecimiento: ${deathPlace || 'Desconocido'}`}
              className="flex items-center justify-center gap-1 text-[12.5px] text-[var(--text-faint)] mt-0.5 w-full"
            >
              <TombstoneIcon className="w-3.5 h-3.5 shrink-0 text-[var(--text-accent-soft)]" />
              <span className={`truncate ${deathPlace ? '' : 'text-[#d45555] font-medium'}`}>
                {deathPlace || 'Desconocido'}
              </span>
            </div>
          )}

          {tier === 'detail' && person.occupation && (
            <div className="text-[12px] text-[var(--text-secondary)] mt-0.5 truncate italic w-full">
              {person.occupation}
            </div>
          )}

          {(notesCount > 0 || docsCount > 0) && (
            <div className="flex items-center justify-center gap-3 mt-1.5">
              {notesCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[12px] text-[var(--text-accent)]">
                  <StickyNote className="w-3.5 h-3.5" />
                  {notesCount}
                </span>
              )}
              {docsCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[12px] text-[var(--text-doc-badge)]">
                  <FileText className="w-3.5 h-3.5" />
                  {docsCount}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
